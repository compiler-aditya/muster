import { dayKey, fromDayKey, addDays, HOUR } from "./time";
import type {
  Card,
  CheckinCard,
  ChipinCard,
  Member,
  MemberId,
  PollCard,
  SplitCard,
  WhenCard,
} from "./types";

/** Kinds where every member is expected to give an answer. */
const ANSWERABLE = new Set(["poll", "when", "rsvp", "question", "note"]);

/** Who has answered this card, or null if the card isn't the answering kind. */
export function answeredBy(card: Card): MemberId[] | null {
  switch (card.kind) {
    case "poll":
      return Object.keys(card.votes);
    case "when":
      return Object.keys(card.picks);
    case "rsvp":
      return Object.keys(card.responses);
    case "question":
      return Object.keys(card.answers);
    case "note":
      return card.seenBy;
    default:
      return null;
  }
}

export function isAnswerable(card: Card): boolean {
  return ANSWERABLE.has(card.kind);
}

/** Members who still owe this card an answer. */
export function waitingOn(card: Card, members: Member[]): Member[] {
  const answered = answeredBy(card);
  if (!answered) return [];
  const set = new Set(answered);
  return members.filter((m) => !set.has(m.id));
}

export function isClosed(card: Card): boolean {
  return card.closedAt !== undefined;
}

/** Finished cards drop to the "Done" section. */
export function isDone(card: Card, now: number): boolean {
  switch (card.kind) {
    case "poll":
    case "when":
      return isClosed(card);
    case "wheel":
      return card.result !== undefined;
    case "todos":
      return card.items.length > 0 && card.items.every((i) => i.done);
    case "countdown":
      return now > card.at + 6 * HOUR;
    case "chipin":
      return card.goalCents > 0 && chipinTotal(card) >= card.goalCents;
    default:
      return false;
  }
}

export function chipinTotal(card: ChipinCard): number {
  return Object.values(card.pledges).reduce((sum, cents) => sum + cents, 0);
}

/** A decided card is a record of what happened, so its wording is locked. */
export function canEdit(card: Card): boolean {
  if (card.kind === "poll" || card.kind === "when") return !isClosed(card);
  if (card.kind === "wheel") return card.result === undefined;
  return true;
}

export function checkinDays(card: CheckinCard): string[] {
  const start = fromDayKey(card.startDay);
  return Array.from({ length: card.days }, (_, i) => dayKey(addDays(start, i)));
}

/** Does this card want something from `me` right now? */
export function needsYou(card: Card, me: MemberId, now: number): boolean {
  if (isDone(card, now)) return false;
  switch (card.kind) {
    case "poll":
    case "when":
    case "rsvp":
    case "question":
    case "note":
      return !answeredBy(card)!.includes(me);
    case "wheel":
      return card.result === undefined;
    case "checkin": {
      const today = dayKey(now);
      return checkinDays(card).includes(today) && !(card.checks[me] ?? []).includes(today);
    }
    case "todos":
      return card.items.some((i) => !i.done && !i.by);
    case "bring":
      return card.items.some((i) => !i.by);
    case "chipin":
      return card.pledges[me] === undefined;
    default:
      return false;
  }
}

export interface Tally {
  id: string;
  label: string;
  count: number;
  voters: MemberId[];
}

export function pollTally(card: PollCard): Tally[] {
  return card.options.map((o) => {
    const voters = Object.entries(card.votes)
      .filter(([, optionId]) => optionId === o.id)
      .map(([memberId]) => memberId);
    return { id: o.id, label: o.label, count: voters.length, voters };
  });
}

/** Options tied for first place. Empty when nobody has voted. */
export function pollLeaders(card: PollCard): Tally[] {
  const tally = pollTally(card);
  const top = Math.max(0, ...tally.map((t) => t.count));
  return top === 0 ? [] : tally.filter((t) => t.count === top);
}

export function whenTally(card: WhenCard): Tally[] {
  return card.slots.map((s) => {
    const voters = Object.entries(card.picks)
      .filter(([, slotIds]) => slotIds.includes(s.id))
      .map(([memberId]) => memberId);
    return { id: s.id, label: s.label, count: voters.length, voters };
  });
}

/** The slot most people can make. First one wins a tie. */
export function whenBest(card: WhenCard): Tally | undefined {
  const tally = whenTally(card);
  const top = Math.max(0, ...tally.map((t) => t.count));
  return top === 0 ? undefined : tally.find((t) => t.count === top);
}

export function splitTotal(card: SplitCard): number {
  return card.expenses.reduce((sum, e) => sum + e.cents, 0);
}

export interface Transfer {
  from: MemberId;
  to: MemberId;
  cents: number;
}

/**
 * Who pays whom so everyone has paid an equal share. Leftover pennies go to
 * the first members in the list, and the people owed the most are paid first.
 */
export function settleUp(card: SplitCard, members: Member[]): Transfer[] {
  const total = splitTotal(card);
  const n = members.length;
  if (n === 0 || total === 0) return [];
  const base = Math.floor(total / n);
  const extra = total - base * n;

  const balance = new Map<MemberId, number>();
  members.forEach((m, i) => balance.set(m.id, -(base + (i < extra ? 1 : 0))));
  for (const e of card.expenses) {
    if (balance.has(e.by)) balance.set(e.by, balance.get(e.by)! + e.cents);
  }

  const order = new Map(members.map((m, i) => [m.id, i]));
  const debtors = members
    .filter((m) => balance.get(m.id)! < 0)
    .map((m) => ({ id: m.id, cents: -balance.get(m.id)! }));
  const creditors = members
    .filter((m) => balance.get(m.id)! > 0)
    .map((m) => ({ id: m.id, cents: balance.get(m.id)! }))
    .sort((a, b) => b.cents - a.cents || order.get(a.id)! - order.get(b.id)!);

  const transfers: Transfer[] = [];
  let c = 0;
  for (const d of debtors) {
    while (d.cents > 0 && c < creditors.length) {
      const pay = Math.min(d.cents, creditors[c].cents);
      if (pay > 0) transfers.push({ from: d.id, to: creditors[c].id, cents: pay });
      d.cents -= pay;
      creditors[c].cents -= pay;
      if (creditors[c].cents === 0) c++;
    }
  }
  return transfers;
}

export function checkinCount(card: CheckinCard, memberId: MemberId): number {
  const days = new Set(checkinDays(card));
  return (card.checks[memberId] ?? []).filter((d) => days.has(d)).length;
}

export function checkinLeader(
  card: CheckinCard,
  members: Member[],
): { member: Member; count: number; tied: boolean } | undefined {
  const counts = members.map((m) => ({ member: m, count: checkinCount(card, m.id) }));
  const top = Math.max(0, ...counts.map((c) => c.count));
  if (top === 0) return undefined;
  const leaders = counts.filter((c) => c.count === top);
  return { ...leaders[0], tied: leaders.length > 1 };
}

export const MAX_PINNED = 3;

export interface Sections {
  pinned: Card[];
  needsYou: Card[];
  board: Card[];
  done: Card[];
}

/** Split the board into the four sections it's drawn in. */
export function sections(cards: Card[], me: MemberId, now: number): Sections {
  const out: Sections = { pinned: [], needsYou: [], board: [], done: [] };
  for (const card of cards) {
    if (card.pinned) out.pinned.push(card);
    else if (isDone(card, now)) out.done.push(card);
    else if (needsYou(card, me, now)) out.needsYou.push(card);
    else out.board.push(card);
  }
  return out;
}

export function memberById(members: Member[], id: MemberId): Member | undefined {
  return members.find((m) => m.id === id);
}

/** "You" for the viewer, first name for everyone else. */
export function nameOf(members: Member[], id: MemberId, me: MemberId): string {
  if (id === me) return "You";
  return memberById(members, id)?.short ?? "Someone";
}
