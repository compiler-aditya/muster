"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { chase, recap } from "./automations";
import { simulatedReplies } from "./demo";
import { reduce, reduceAll, type Action, type ActionBody } from "./reducer";
import type { Group, MemberId } from "./types";

/**
 * The client-side store for one group. Today it keeps the group in this
 * browser (localStorage) and syncs between tabs. Every change goes through
 * `dispatch` as an Action, so swapping this for a server-backed store later
 * means sending the same actions over the network instead.
 */

const STORAGE_VERSION = 1;

interface Stored {
  v: number;
  group: Group;
}

export interface GroupStore {
  group: Group;
  me: MemberId;
  /** A clock that ticks every 30 seconds, safe to read during render. */
  now: number;
  dispatch: (body: ActionBody) => void;
  apply: (actions: Action[]) => void;
  /** Run the automations now. Returns how many log entries they wrote. */
  runChase: () => number;
  runRecap: () => void;
  reset: () => void;
  newId: () => string;
  toast: (message: string) => void;
}

const Ctx = createContext<GroupStore | null>(null);

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  }
  return Math.random().toString(36).slice(2, 14);
}

function load(key: string): Group | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const stored = JSON.parse(raw) as Stored;
    if (stored?.v !== STORAGE_VERSION || !stored.group?.cards) return null;
    return stored.group;
  } catch {
    return null;
  }
}

interface ProviderProps {
  /** Builds the starting group. Called in the browser, after mount. */
  seed: (now: number) => Group;
  /** localStorage key. Leave out to keep the group in memory only. */
  storageKey?: string;
  children: ReactNode;
}

/**
 * Children always render. Until the group has loaded (it lives in the
 * browser), anything that reads it should sit inside <WhenReady>.
 */
export function GroupProvider({ seed, storageKey, children }: ProviderProps) {
  const [group, setGroup] = useState<Group | null>(null);
  const [now, setNow] = useState(0);
  const [toasts, setToasts] = useState<{ id: string; message: string }[]>([]);
  const groupRef = useRef<Group | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const seedRef = useRef(seed);

  const commit = useCallback(
    (next: Group) => {
      groupRef.current = next;
      setGroup(next);
      if (!storageKey) return;
      try {
        const stored: Stored = { v: STORAGE_VERSION, group: next };
        window.localStorage.setItem(storageKey, JSON.stringify(stored));
      } catch {
        // Storage is full or blocked. The board still works for this visit.
      }
    },
    [storageKey],
  );

  const toast = useCallback((message: string) => {
    const id = newId();
    setToasts((list) => [...list.slice(-2), { id, message }]);
    timers.current.push(setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 3200));
  }, []);

  // Load after mount: the saved group and the clock only exist in the browser.
  useEffect(() => {
    const t = Date.now();
    const initial = (storageKey && load(storageKey)) || seedRef.current(t);
    groupRef.current = initial;
    setGroup(initial);
    setNow(t);

    const tick = setInterval(() => setNow(Date.now()), 30_000);
    const onStorage = (e: StorageEvent) => {
      if (!storageKey || e.key !== storageKey) return;
      const other = load(storageKey);
      if (other) {
        groupRef.current = other;
        setGroup(other);
      }
    };
    window.addEventListener("storage", onStorage);
    const pending = timers.current;
    return () => {
      clearInterval(tick);
      window.removeEventListener("storage", onStorage);
      pending.forEach(clearTimeout);
    };
  }, [storageKey]);

  const store = useMemo<GroupStore | null>(() => {
    if (!group) return null;
    const me = group.youId;

    const apply = (actions: Action[]) => {
      const current = groupRef.current;
      if (!current || actions.length === 0) return;
      const next = reduceAll(current, actions);
      if (next !== current) commit(next);
    };

    const dispatch = (body: ActionBody) => {
      const current = groupRef.current;
      if (!current) return;
      const t = Date.now();
      setNow(t);
      const next = reduce(current, { ...body, actor: me, at: t } as Action);
      if (next !== current) commit(next);
    };

    const runChase = () => {
      const current = groupRef.current;
      if (!current) return 0;
      const t = Date.now();
      setNow(t);
      const actions = chase(current, t, { newId, skip: me });
      apply(actions);
      const entries = actions.reduce((n, a) => (a.type === "log.add" ? n + a.entries.length : n), 0);

      if (current.demo) {
        const nudged = actions.flatMap((a) => (a.type === "card.nudged" ? [a.cardId] : []));
        if (nudged.length) {
          timers.current.push(
            setTimeout(() => {
              const latest = groupRef.current;
              if (latest) apply(simulatedReplies(latest, nudged, Date.now()));
            }, 2600),
          );
        }
      }
      return entries;
    };

    const runRecap = () => {
      const current = groupRef.current;
      if (!current) return;
      const t = Date.now();
      setNow(t);
      apply(recap(current, t, { newId, skip: me }));
    };

    const reset = () => {
      const t = Date.now();
      setNow(t);
      commit(seedRef.current(t));
    };

    return { group, me, now, dispatch, apply, runChase, runRecap, reset, newId, toast };
  }, [group, now, commit, toast]);

  return (
    <Ctx.Provider value={store}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-3 z-[70] flex flex-col items-center gap-2 px-4"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="animate-land rounded-xl border-[1.5px] border-ink bg-ink px-4 py-2 text-sm font-medium text-white shadow-hard-sm"
          >
            {t.message}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useGroup(): GroupStore {
  const store = useContext(Ctx);
  if (!store) throw new Error("useGroup must be used inside a GroupProvider, within <WhenReady>");
  return store;
}

/** Renders children once the group has loaded, and the fallback before that. */
export function WhenReady({ fallback = null, children }: { fallback?: ReactNode; children: ReactNode }) {
  const store = useContext(Ctx);
  return <>{store ? children : fallback}</>;
}
