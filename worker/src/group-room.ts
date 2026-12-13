import { DurableObject } from "cloudflare:workers";
import { closeDue } from "../../src/lib/automations";
import { newId } from "../../src/lib/id";
import { admit, diff, emptyGroup, LIMITS, nextDeadline } from "../../src/lib/live/room";
import { clientMessage, CLOSE, type Refusal, type ServerMessage } from "../../src/lib/live/wire";
import { reduce, type Action } from "../../src/lib/reducer";
import type { Card, Group, MemberId } from "../../src/lib/types";

/** What the server remembers about one connected browser, across hibernation. */
interface Seat {
  me: MemberId;
}

interface Meta {
  id: string;
  name: string;
  emoji: string;
  currency?: string;
  look?: Group["look"];
  members: Group["members"];
  log: Group["log"];
  /** Card ids in display order. The cards themselves are one row each. */
  order: string[];
}

const DAY = 24 * 60 * 60 * 1000;

/** A member's id is a hash of their secret key, so nobody can act as someone else. */
async function memberIdFor(key: string): Promise<MemberId> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `m${hex.slice(0, 20)}`;
}

/**
 * One shared group: its cards, its members and every browser looking at it.
 * There is one of these per group, addressed by the group's secret id.
 *
 * Browsers send actions over a WebSocket. Each action is checked, applied by
 * the same reducer the browser uses, saved, and then sent to everyone, so all
 * screens replay the same actions in the same order.
 */
export class GroupRoom extends DurableObject<Env> {
  /** The group in memory. Rebuilt from storage whenever the object wakes up. */
  private group: Group | null = null;
  private created = false;
  /** Recent action counts per browser. Forgotten on hibernation, which is fine. */
  private recent = new Map<WebSocket, { since: number; count: number }>();

  /** True once `create` has run. Checks storage without writing to it. */
  private exists(): boolean {
    if (this.created) return true;
    const rows = this.ctx.storage.sql
      .exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'meta'")
      .toArray();
    this.created = rows.length > 0;
    return this.created;
  }

  /** Called once by the Worker when someone starts a group. */
  create(id: string, name: string, emoji: string, currency?: string): boolean {
    if (this.exists()) return false;
    const group = emptyGroup(id, name, emoji, currency);
    const sql = this.ctx.storage.sql;
    this.ctx.storage.transactionSync(() => {
      sql.exec("CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
      sql.exec("CREATE TABLE cards (id TEXT PRIMARY KEY, json TEXT NOT NULL)");
      sql.exec("CREATE TABLE acts (id TEXT PRIMARY KEY, at INTEGER NOT NULL)");
      sql.exec("INSERT INTO meta (key, value) VALUES ('group', ?)", JSON.stringify(this.metaOf(group)));
    });
    this.created = true;
    this.group = group;
    return true;
  }

  private metaOf(group: Group): Meta {
    return {
      id: group.id,
      name: group.name,
      emoji: group.emoji,
      currency: group.currency,
      look: group.look,
      members: group.members,
      log: group.log,
      order: group.cards.map((c) => c.id),
    };
  }

  private load(): Group {
    if (this.group) return this.group;
    const sql = this.ctx.storage.sql;
    const meta = JSON.parse(
      sql.exec<{ value: string }>("SELECT value FROM meta WHERE key = 'group'").one().value,
    ) as Meta;
    const byId = new Map<string, Card>();
    for (const row of sql.exec<{ id: string; json: string }>("SELECT id, json FROM cards")) {
      byId.set(row.id, JSON.parse(row.json) as Card);
    }
    this.group = {
      id: meta.id,
      name: meta.name,
      emoji: meta.emoji,
      currency: meta.currency,
      look: meta.look,
      members: meta.members,
      log: meta.log,
      youId: "",
      cards: meta.order.flatMap((id) => byId.get(id) ?? []),
    };
    return this.group;
  }

  /**
   * Write only what changed, in one transaction, and only then replace the
   * copy in memory. Returns false when a card has grown too big to store.
   */
  private save(prev: Group, next: Group, actId?: string, at = Date.now()): boolean {
    const { changed, removed, meta } = diff(prev, next);
    const rows = changed.map((card) => ({ id: card.id, json: JSON.stringify(card) }));
    if (rows.some((row) => row.json.length > LIMITS.cardBytes)) return false;

    const sql = this.ctx.storage.sql;
    this.ctx.storage.transactionSync(() => {
      for (const row of rows) {
        sql.exec("INSERT INTO cards (id, json) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET json = excluded.json", row.id, row.json);
      }
      for (const id of removed) sql.exec("DELETE FROM cards WHERE id = ?", id);
      if (meta) sql.exec("UPDATE meta SET value = ? WHERE key = 'group'", JSON.stringify(this.metaOf(next)));
      if (actId) {
        sql.exec("INSERT OR IGNORE INTO acts (id, at) VALUES (?, ?)", actId, at);
        sql.exec("DELETE FROM acts WHERE at < ?", at - DAY);
      }
    });
    this.group = next;
    return true;
  }

  private seen(actId: string): boolean {
    return this.ctx.storage.sql.exec("SELECT 1 FROM acts WHERE id = ?", actId).toArray().length > 0;
  }

  private broadcast(message: ServerMessage): void {
    const text = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) {
      // Browsers that have not said hello yet have no board to update.
      if (!ws.deserializeAttachment()) continue;
      try {
        ws.send(text);
      } catch {
        // That browser is gone. Its close event tidies up.
      }
    }
  }

  private async schedule(group: Group): Promise<void> {
    const deadline = nextDeadline(group);
    if (deadline === null) await this.ctx.storage.deleteAlarm();
    else await this.ctx.storage.setAlarm(Math.max(deadline, Date.now() + 1000));
  }

  /** Too many actions too quickly from one browser. */
  private flooding(ws: WebSocket, now: number): boolean {
    const window = this.recent.get(ws);
    if (!window || now - window.since > 10_000) {
      this.recent.set(ws, { since: now, count: 1 });
      return false;
    }
    window.count += 1;
    return window.count > LIMITS.burst;
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("Expected a WebSocket", { status: 426 });
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    // A browser cannot read the status of a refused upgrade, so refusals are
    // sent as a close code on an accepted socket instead.
    const refuse = (code: number, reason: string) => {
      server.accept();
      server.close(code, reason);
      return new Response(null, { status: 101, webSocket: client });
    };
    if (!this.exists()) return refuse(CLOSE.missing, "No such group");
    if (this.ctx.getWebSockets().length >= LIMITS.sockets) return refuse(CLOSE.busy, "Group is busy");

    // Answered by the runtime itself, so a quiet group can stay asleep.
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw !== "string" || raw.length > LIMITS.messageBytes) {
      ws.close(1009, "Message too big");
      return;
    }
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      ws.close(1007, "Not JSON");
      return;
    }
    const parsed = clientMessage.safeParse(json);
    if (!parsed.success) return;
    const message = parsed.data;

    if (message.t === "hello") {
      const me = await memberIdFor(message.key);
      ws.serializeAttachment({ me } satisfies Seat);
      // The snapshot is read after the last await, so nothing can slip in
      // between it and the updates this browser now starts receiving.
      const welcome: ServerMessage = { t: "welcome", me, group: this.load() };
      ws.send(JSON.stringify(welcome));
      return;
    }

    const seat = ws.deserializeAttachment() as Seat | null;
    if (!seat) return;
    const no = (why: Refusal) => ws.send(JSON.stringify({ t: "no", id: message.id, why } satisfies ServerMessage));

    const now = Date.now();
    if (this.flooding(ws, now)) return no("slow");
    // A browser re-sends what it is unsure about after reconnecting.
    if (this.seen(message.id)) return no("dup");

    const group = this.load();
    const verdict = admit(group, seat.me, message.body, now);
    if (!verdict.ok) return no(verdict.why);
    const next = reduce(group, verdict.action);
    if (next === group) return no("noop");
    if (!this.save(group, next, message.id, now)) return no("full");

    this.broadcast({ t: "did", id: message.id, action: verdict.action });
    await this.schedule(next);
  }

  /** A deadline has passed: close what is due and tell everyone. */
  async alarm(): Promise<void> {
    if (!this.exists()) return;
    const now = Date.now();
    let group = this.load();
    const actions: Action[] = closeDue(group, now, { newId, quiet: true });
    for (const action of actions) {
      const next = reduce(group, action);
      if (next === group) continue;
      if (!this.save(group, next)) continue;
      group = next;
      this.broadcast({ t: "did", action });
    }
    await this.schedule(group);
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    this.recent.delete(ws);
    try {
      // Finish the closing handshake, echoing the code when it is one we may send.
      if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) ws.close(code, reason);
      else ws.close();
    } catch {
      // Already closed.
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    this.recent.delete(ws);
  }
}
