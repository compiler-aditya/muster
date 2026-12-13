"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { socketUrl } from "../api";
import { newId } from "../id";
import { reduce, type Action, type ActionBody } from "../reducer";
import { GroupContext, useToasts, type GroupLinks, type GroupStore } from "../store";
import type { Group, MemberId } from "../types";
import { forgetGroup, groupHref, rememberGroup, saveName, seatFor, setViewingDemo } from "./local";
import { CLOSE, type ServerMessage } from "./wire";

/**
 * The store for a shared group. It gives the board the same interface as the
 * demo's store, but the group lives on the server:
 *
 *   - `confirmed` is the group as the server last told us it is.
 *   - Our own actions are shown at once (`pending`) and sent to the server.
 *   - The server sends every accepted action to everyone, in one order. When
 *     ours comes back it moves from `pending` into `confirmed`.
 *
 * So what you see is always "what the server said, plus what I just did".
 */

interface Pending {
  id: string;
  body: ActionBody;
  at: number;
}

interface Sync {
  confirmed: Group | null;
  me: MemberId | null;
  pending: Pending[];
  online: boolean;
  /** The link does not lead to a group. */
  missing: boolean;
  /** Connections that failed in a row. */
  failures: number;
}

type SyncEvent =
  | { e: "welcome"; me: MemberId; group: Group }
  | { e: "did"; id?: string; action: Action }
  | { e: "no"; id: string }
  | { e: "sent"; pending: Pending }
  | { e: "offline" }
  | { e: "missing" };

const START: Sync = { confirmed: null, me: null, pending: [], online: false, missing: false, failures: 0 };

function sync(state: Sync, event: SyncEvent): Sync {
  switch (event.e) {
    case "welcome":
      return { ...state, confirmed: event.group, me: event.me, online: true, missing: false, failures: 0 };
    case "did":
      return {
        ...state,
        confirmed: state.confirmed && reduce(state.confirmed, event.action),
        pending: event.id ? state.pending.filter((p) => p.id !== event.id) : state.pending,
      };
    case "no":
      return { ...state, pending: state.pending.filter((p) => p.id !== event.id) };
    case "sent":
      return { ...state, pending: [...state.pending, event.pending] };
    case "offline":
      return { ...state, online: false, failures: state.failures + 1 };
    case "missing":
      return { ...state, missing: true, online: false };
  }
}

/** "unreachable" means the group has never loaded and the connection keeps failing. */
export type LivePhase = "connecting" | "unreachable" | "missing" | "joining" | "ready";

// "joining" covers two cases: a plain link to the group, which asks for a name
// first, and a link to one card, which shows the card and asks for a name only
// when the visitor answers it.

export interface LiveGroup {
  id: string;
  phase: LivePhase;
  /** Enough to greet someone who has the link but has not joined yet. */
  preview: { name: string; emoji: string; members: number } | null;
  /** Joins the group, then does whatever the visitor tried to do before they had a name. */
  join: (name: string) => void;
  /**
   * The group as a visitor sees it before joining. They can look at a card,
   * but anything they try to do is held until they give a name.
   */
  guest: GroupStore | null;
  /** The visitor tried to answer something, so it is time to ask their name. */
  asking: boolean;
  /** Drop what the visitor tried to do. */
  cancel: () => void;
}

const LiveContext = createContext<LiveGroup | null>(null);

export function useLiveGroup(): LiveGroup | null {
  return useContext(LiveContext);
}

const noop = () => {};

/** Stands in for the provider when the link has no usable group id in it. */
export function NoLiveGroup({ phase, children }: { phase: "connecting" | "missing"; children: ReactNode }) {
  const value = useMemo<LiveGroup>(
    () => ({ id: "", phase, preview: null, join: noop, guest: null, asking: false, cancel: noop }),
    [phase],
  );
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export function LiveGroupProvider({ id, children }: { id: string; children: ReactNode }) {
  const [seat] = useState(() => seatFor(id));
  const [state, send] = useReducer(sync, START);
  const [now, setNow] = useState(0);
  const { toast, toasts } = useToasts();

  const socket = useRef<WebSocket | null>(null);
  /** True once the server has welcomed the current socket. */
  const welcomed = useRef(false);
  /** Our unanswered actions, kept outside React so a reconnect can re-send them. */
  const queue = useRef<Pending[]>([]);
  const shown = useRef<Group | null>(null);

  const act = useCallback((body: ActionBody) => {
    const at = Date.now();
    const current = shown.current;
    const me = current?.youId;
    // Skip what would change nothing, like the demo's store does.
    if (current && me && reduce(current, { ...body, actor: me, at } as Action) === current) return;
    const pending: Pending = { id: newId(), body, at };
    queue.current.push(pending);
    setNow(at);
    send({ e: "sent", pending });
    const ws = socket.current;
    if (ws && welcomed.current && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ t: "act", id: pending.id, body }));
    }
  }, []);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 30_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const url = socketUrl(`/api/groups/${id}/ws`);
    let stopped = false;
    let attempt = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let beat: ReturnType<typeof setInterval> | undefined;

    const connect = () => {
      const ws = new WebSocket(url);
      socket.current = ws;
      let lastPong = Date.now();

      ws.onopen = () => {
        ws.send(JSON.stringify({ t: "hello", key: seat.key }));
        // A connection can die without telling the browser. Ask every 30 seconds.
        beat = setInterval(() => {
          if (Date.now() - lastPong > 75_000) ws.close();
          else if (ws.readyState === WebSocket.OPEN) ws.send("ping");
        }, 30_000);
      };

      ws.onmessage = (event) => {
        if (event.data === "pong") {
          lastPong = Date.now();
          return;
        }
        let message: ServerMessage;
        try {
          message = JSON.parse(event.data as string) as ServerMessage;
        } catch {
          return;
        }

        if (message.t === "welcome") {
          attempt = 0;
          welcomed.current = true;
          send({ e: "welcome", me: message.me, group: message.group });
          const isMember = message.group.members.some((m) => m.id === message.me);
          const joining = queue.current.some((p) => p.body.type === "member.join");
          if (!isMember && !joining && seat.joinAs) {
            // You started this group: join it under the name you gave.
            const pending: Pending = { id: newId(), body: { type: "member.join", name: seat.joinAs }, at: Date.now() };
            queue.current.push(pending);
            send({ e: "sent", pending });
          }
          // Anything done while offline, or not yet answered, goes out again.
          // The server ignores what it already applied.
          for (const p of queue.current) ws.send(JSON.stringify({ t: "act", id: p.id, body: p.body }));
        } else if (message.t === "did") {
          if (message.id) queue.current = queue.current.filter((p) => p.id !== message.id);
          send({ e: "did", id: message.id, action: message.action });
        } else if (message.t === "no") {
          queue.current = queue.current.filter((p) => p.id !== message.id);
          send({ e: "no", id: message.id });
          if (message.why === "full") toast("That didn't fit. This group has reached a limit.");
          if (message.why === "slow") toast("Slow down a little. That one wasn't saved.");
        }
      };

      ws.onclose = (event) => {
        clearInterval(beat);
        welcomed.current = false;
        if (socket.current === ws) socket.current = null;
        if (stopped) return;
        if (event.code === CLOSE.missing) {
          stopped = true;
          forgetGroup(id);
          send({ e: "missing" });
          return;
        }
        send({ e: "offline" });
        const wait = event.code === CLOSE.busy ? 15_000 : Math.min(15_000, 500 * 2 ** attempt);
        attempt += 1;
        retry = setTimeout(connect, wait + Math.random() * 300);
      };
    };

    // Deferred by a tick, so a mount that is undone at once (as React does in
    // development) never opens a connection just to drop it.
    retry = setTimeout(connect, 0);

    // Coming back to the tab, or back online, reconnects without waiting out the timer.
    const wake = () => {
      if (stopped || socket.current || document.visibilityState !== "visible") return;
      clearTimeout(retry);
      connect();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);

    return () => {
      stopped = true;
      clearTimeout(retry);
      clearInterval(beat);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      socket.current?.close();
      socket.current = null;
      welcomed.current = false;
    };
  }, [id, seat, toast]);

  const { confirmed, me, pending, online } = state;
  const { missing } = state;

  const group = useMemo<Group | null>(() => {
    if (!confirmed || !me) return null;
    let next = confirmed;
    for (const p of pending) next = reduce(next, { ...p.body, actor: me, at: p.at } as Action);
    return { ...next, youId: me };
  }, [confirmed, me, pending]);

  useEffect(() => {
    shown.current = group;
  }, [group]);

  const isMember = Boolean(group && me && group.members.some((m) => m.id === me));
  const name = group?.name;
  const emoji = group?.emoji;

  // Once you are in, this browser remembers the group and opens it by default.
  useEffect(() => {
    if (!isMember || !name || !emoji) return;
    rememberGroup({ id, name, emoji });
    setViewingDemo(false);
  }, [id, isMember, name, emoji]);

  const links = useMemo<GroupLinks>(
    () => ({
      board: groupHref(id),
      log: `/g/log#${id}`,
      card: (cardId) => `/g?card=${cardId}#${id}`,
    }),
    [id],
  );

  /** What a visitor tried to do before they had a name. */
  const [held, setHeld] = useState<ActionBody[]>([]);
  const hold = useCallback((body: ActionBody) => setHeld((before) => [...before, body].slice(-4)), []);
  const cancel = useCallback(() => setHeld([]), []);

  const base = useMemo(() => {
    if (!group || !me) return null;
    return {
      group,
      me,
      now,
      // The automations run on the server for a shared group.
      apply: noop,
      runChase: () => 0,
      runRecap: noop,
      reset: noop,
      newId,
      toast,
      links,
      online,
    };
  }, [group, me, now, toast, links, online]);

  const store = useMemo<GroupStore | null>(
    () => (base && isMember ? { ...base, dispatch: act } : null),
    [base, isMember, act],
  );
  const guest = useMemo<GroupStore | null>(
    () => (base && !isMember ? { ...base, dispatch: hold } : null),
    [base, isMember, hold],
  );

  const join = useCallback(
    (as: string) => {
      saveName(as);
      act({ type: "member.join", name: as });
      // The server takes these in order, so the join lands before the answer.
      held.forEach(act);
      setHeld([]);
    },
    [act, held],
  );

  const members = group?.members.length ?? 0;
  const stuck = state.failures >= 2;
  const live = useMemo<LiveGroup>(() => {
    const phase: LivePhase = missing
      ? "missing"
      : !name || !emoji
        ? stuck
          ? "unreachable"
          : "connecting"
        : isMember
          ? "ready"
          : "joining";
    return {
      id,
      phase,
      preview: name && emoji ? { name, emoji, members } : null,
      join,
      guest,
      asking: held.length > 0,
      cancel,
    };
  }, [id, missing, stuck, name, emoji, members, isMember, join, guest, held, cancel]);

  return (
    <LiveContext.Provider value={live}>
      <GroupContext.Provider value={store}>
        {children}
        {toasts}
      </GroupContext.Provider>
    </LiveContext.Provider>
  );
}
