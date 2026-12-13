import { checkinDays, isClosed, MAX_PINNED, pollLeaders } from "./selectors";
import type { Card, Group, LogEntry, MemberId, Photo, RsvpValue } from "./types";

/** The automations act as this "member". */
export const SYSTEM: MemberId = "system";

/**
 * Everything that can happen to a group. The reducer is pure and checks every
 * write, so a bad or stale action is ignored instead of corrupting the board.
 * New ids always come in on the action, never from inside the reducer.
 */
export type ActionBody =
  | { type: "poll.vote"; cardId: string; optionId: string }
  | { type: "poll.close"; cardId: string }
  | { type: "when.toggle"; cardId: string; slotId: string }
  | { type: "when.none"; cardId: string }
  | { type: "when.close"; cardId: string }
  | { type: "wheel.spin"; cardId: string; result: string }
  | { type: "rsvp.set"; cardId: string; value: RsvpValue }
  | { type: "bring.claim"; cardId: string; itemId: string }
  | { type: "bring.add"; cardId: string; itemId: string; label: string }
  | { type: "todos.claim"; cardId: string; itemId: string }
  | { type: "todos.toggle"; cardId: string; itemId: string }
  | { type: "todos.add"; cardId: string; itemId: string; label: string }
  | { type: "split.add"; cardId: string; expenseId: string; label: string; cents: number }
  | { type: "note.ack"; cardId: string }
  | { type: "question.answer"; cardId: string; text: string }
  | { type: "checkin.mark"; cardId: string; day: string }
  | { type: "photos.add"; cardId: string; photos: Omit<Photo, "by">[] }
  | { type: "card.pin"; cardId: string; pinned: boolean }
  | { type: "card.remove"; cardId: string }
  | { type: "card.nudged"; cardId: string }
  | { type: "card.reminded"; cardId: string }
  | { type: "cards.post"; cards: Card[] }
  | { type: "log.add"; entries: LogEntry[] };

export type Action = ActionBody & { actor: MemberId; at: number };

function update<K extends Card["kind"]>(
  group: Group,
  cardId: string,
  kind: K | null,
  fn: (card: Extract<Card, { kind: K }>) => Card | null,
): Group {
  let changed = false;
  const cards = group.cards.map((card) => {
    if (card.id !== cardId) return card;
    if (kind !== null && card.kind !== kind) return card;
    const next = fn(card as Extract<Card, { kind: K }>);
    if (!next || next === card) return card;
    changed = true;
    return next;
  });
  return changed ? { ...group, cards } : group;
}

const clean = (s: string, max = 120) => s.trim().replace(/\s+/g, " ").slice(0, max);

export function reduce(group: Group, action: Action): Group {
  const { actor, at } = action;

  switch (action.type) {
    case "poll.vote":
      return update(group, action.cardId, "poll", (card) => {
        if (isClosed(card)) return null;
        if (!card.options.some((o) => o.id === action.optionId)) return null;
        const votes = { ...card.votes };
        // Tapping your current choice takes the vote back.
        if (votes[actor] === action.optionId) delete votes[actor];
        else votes[actor] = action.optionId;
        return { ...card, votes };
      });

    case "poll.close":
      return update(group, action.cardId, "poll", (card) => {
        if (isClosed(card)) return null;
        const leaders = pollLeaders(card);
        return {
          ...card,
          closedAt: at,
          winnerId: leaders.length === 1 ? leaders[0].id : undefined,
        };
      });

    case "when.toggle":
      return update(group, action.cardId, "when", (card) => {
        if (isClosed(card)) return null;
        if (!card.slots.some((s) => s.id === action.slotId)) return null;
        const mine = card.picks[actor] ?? [];
        const next = mine.includes(action.slotId)
          ? mine.filter((id) => id !== action.slotId)
          : [...mine, action.slotId];
        return { ...card, picks: { ...card.picks, [actor]: next } };
      });

    case "when.none":
      return update(group, action.cardId, "when", (card) => {
        if (isClosed(card)) return null;
        return { ...card, picks: { ...card.picks, [actor]: [] } };
      });

    case "when.close":
      return update(group, action.cardId, "when", (card) =>
        isClosed(card) ? null : { ...card, closedAt: at },
      );

    case "wheel.spin":
      return update(group, action.cardId, "wheel", (card) => {
        if (card.result !== undefined) return null;
        if (!card.names.includes(action.result)) return null;
        return { ...card, result: action.result, spunBy: actor, closedAt: at };
      });

    case "rsvp.set":
      return update(group, action.cardId, "rsvp", (card) => {
        const responses = { ...card.responses };
        if (responses[actor] === action.value) delete responses[actor];
        else responses[actor] = action.value;
        return { ...card, responses };
      });

    case "bring.claim":
      return update(group, action.cardId, "bring", (card) => {
        const item = card.items.find((i) => i.id === action.itemId);
        // You can claim a free item or give back your own, never take someone else's.
        if (!item || (item.by && item.by !== actor)) return null;
        return {
          ...card,
          items: card.items.map((i) =>
            i.id === item.id ? { ...i, by: i.by ? undefined : actor } : i,
          ),
        };
      });

    case "bring.add":
      return update(group, action.cardId, "bring", (card) => {
        const label = clean(action.label, 60);
        if (!label || card.items.length >= 30) return null;
        return { ...card, items: [...card.items, { id: action.itemId, label }] };
      });

    case "todos.claim":
      return update(group, action.cardId, "todos", (card) => {
        const item = card.items.find((i) => i.id === action.itemId);
        if (!item || item.done || (item.by && item.by !== actor)) return null;
        return {
          ...card,
          items: card.items.map((i) =>
            i.id === item.id ? { ...i, by: i.by ? undefined : actor } : i,
          ),
        };
      });

    case "todos.toggle":
      return update(group, action.cardId, "todos", (card) => {
        const item = card.items.find((i) => i.id === action.itemId);
        if (!item) return null;
        return {
          ...card,
          items: card.items.map((i) =>
            // Ticking an unclaimed to-do also puts your name on it.
            i.id === item.id ? { ...i, done: !i.done, by: i.by ?? actor } : i,
          ),
        };
      });

    case "todos.add":
      return update(group, action.cardId, "todos", (card) => {
        const label = clean(action.label, 80);
        if (!label || card.items.length >= 30) return null;
        return {
          ...card,
          items: [...card.items, { id: action.itemId, label, done: false }],
        };
      });

    case "split.add":
      return update(group, action.cardId, "split", (card) => {
        const label = clean(action.label, 60);
        const cents = Math.round(action.cents);
        if (!label || !Number.isFinite(cents) || cents <= 0 || cents > 100_000_00) return null;
        return {
          ...card,
          expenses: [...card.expenses, { id: action.expenseId, by: actor, label, cents }],
        };
      });

    case "note.ack":
      return update(group, action.cardId, "note", (card) =>
        card.seenBy.includes(actor) ? null : { ...card, seenBy: [...card.seenBy, actor] },
      );

    case "question.answer":
      return update(group, action.cardId, "question", (card) => {
        const text = clean(action.text, 280);
        if (!text) return null;
        return { ...card, answers: { ...card.answers, [actor]: text } };
      });

    case "checkin.mark":
      return update(group, action.cardId, "checkin", (card) => {
        if (!checkinDays(card).includes(action.day)) return null;
        const mine = card.checks[actor] ?? [];
        if (mine.includes(action.day)) return null;
        return { ...card, checks: { ...card.checks, [actor]: [...mine, action.day] } };
      });

    case "photos.add":
      return update(group, action.cardId, "photos", (card) => {
        if (action.photos.length === 0) return null;
        const added = action.photos.map((p) => ({ ...p, by: actor }));
        return { ...card, photos: [...card.photos, ...added].slice(0, 60) };
      });

    case "card.pin": {
      if (action.pinned && group.cards.filter((c) => c.pinned).length >= MAX_PINNED) return group;
      return update(group, action.cardId, null, (card) =>
        Boolean(card.pinned) === action.pinned ? null : { ...card, pinned: action.pinned },
      );
    }

    case "card.remove": {
      const cards = group.cards.filter((c) => c.id !== action.cardId);
      return cards.length === group.cards.length ? group : { ...group, cards };
    }

    case "card.nudged":
      return update(group, action.cardId, null, (card) => ({ ...card, nudgedAt: at }));

    case "card.reminded":
      return update(group, action.cardId, null, (card) => ({ ...card, remindedAt: at }));

    case "cards.post": {
      const existing = new Set(group.cards.map((c) => c.id));
      const fresh = action.cards.filter((c) => !existing.has(c.id));
      return fresh.length ? { ...group, cards: [...fresh, ...group.cards] } : group;
    }

    case "log.add":
      return action.entries.length
        ? { ...group, log: [...action.entries, ...group.log].slice(0, 200) }
        : group;
  }
}

export function reduceAll(group: Group, actions: Action[]): Group {
  return actions.reduce(reduce, group);
}
