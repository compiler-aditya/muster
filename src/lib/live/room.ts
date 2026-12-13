import type { Action } from "../reducer";
import type { Card, Group, MemberId } from "../types";
import { clientAction, type Refusal } from "./wire";

/**
 * The rules of a shared group, with no storage or network in them. The server
 * runs every incoming action through `admit` before the reducer sees it.
 */

export const LIMITS = {
  cards: 200,
  photosPerCard: 12,
  /** One stored card, including its photos. Kept under the 2 MB row limit. */
  cardBytes: 1_500_000,
  /** One message from a browser. */
  messageBytes: 1_600_000,
  /** Browsers connected to one group at once. */
  sockets: 100,
  /** Actions one browser may send in ten seconds. */
  burst: 80,
};

export function emptyGroup(id: string, name: string, emoji: string, currency?: string): Group {
  // `youId` is filled in by each browser. The server has no "you".
  return { id, name, emoji, currency, members: [], youId: "", cards: [], log: [] };
}

export type Verdict = { ok: true; action: Action } | { ok: false; why: Refusal };

/**
 * Decide whether `actor` may do what `raw` asks, and turn it into a trusted
 * action. Who acted and when always come from the server, never the browser.
 */
export function admit(group: Group, actor: MemberId, raw: unknown, at: number): Verdict {
  const parsed = clientAction.safeParse(raw);
  if (!parsed.success) return { ok: false, why: "bad" };
  const body = parsed.data;

  const isMember = group.members.some((m) => m.id === actor);
  if (body.type !== "member.join" && !isMember) return { ok: false, why: "outsider" };

  if (body.type === "cards.post") {
    if (group.cards.length + body.cards.length > LIMITS.cards) return { ok: false, why: "full" };
    // A posted card always belongs to the person who posted it, now.
    const cards = body.cards.map((card) => ({ ...card, createdBy: actor, createdAt: at }) as Card);
    return { ok: true, action: { type: "cards.post", cards, actor, at } };
  }

  if (body.type === "photos.add") {
    const card = group.cards.find((c) => c.id === body.cardId);
    if (card?.kind === "photos" && card.photos.length + body.photos.length > LIMITS.photosPerCard) {
      return { ok: false, why: "full" };
    }
  }

  return { ok: true, action: { ...body, actor, at } as Action };
}

/** The next moment a poll or a when-works card has to be closed, if any. */
export function nextDeadline(group: Group): number | null {
  let next: number | null = null;
  for (const card of group.cards) {
    if (card.closedAt !== undefined || card.closesAt === undefined) continue;
    if (card.kind !== "poll" && card.kind !== "when") continue;
    if (next === null || card.closesAt < next) next = card.closesAt;
  }
  return next;
}

/** What changed between two versions of a group, so only that is written to storage. */
export function diff(prev: Group, next: Group): { changed: Card[]; removed: string[]; meta: boolean } {
  const before = new Map(prev.cards.map((c) => [c.id, c]));
  const changed: Card[] = [];
  for (const card of next.cards) {
    if (before.get(card.id) !== card) changed.push(card);
    before.delete(card.id);
  }
  const sameOrder =
    prev.cards.length === next.cards.length && prev.cards.every((c, i) => c.id === next.cards[i].id);
  const meta =
    !sameOrder ||
    prev.members !== next.members ||
    prev.log !== next.log ||
    prev.name !== next.name ||
    prev.emoji !== next.emoji ||
    prev.currency !== next.currency ||
    prev.look !== next.look;
  return { changed, removed: [...before.keys()], meta };
}
