import { SYSTEM, type Action } from "./reducer";
import {
  isDone,
  pollLeaders,
  pollTally,
  waitingOn,
  whenBest,
} from "./selectors";
import { DAY, fmtClock, fmtDate, fmtTime, HOUR, listNames } from "./time";
import type { Card, Group, LogEntry, Member, MemberId, WheelCard } from "./types";

/**
 * The four automations. Each one is a pure function from (group, now) to the
 * actions it wants applied, so the same code can run from a button in the
 * demo or from a scheduled job on a server.
 *
 *   1. result   - close polls that hit their deadline and announce the winner
 *   2. nudge    - email only the people who haven't answered, once a day per card
 *   3. reminder - the day before an event, remind everyone
 *   4. recap    - a five-line weekly summary
 */

export interface AutomationOptions {
  /** Makes ids for new cards and log entries. */
  newId: () => string;
  /** A member who should not be counted as emailed (the person looking at the demo). */
  skip?: MemberId;
  /** Nothing is emailed. Shared groups run like this until email exists. */
  quiet?: boolean;
}

const NUDGE_KINDS = new Set(["poll", "when", "rsvp", "question"]);
const NUDGE_EVERY = DAY;
const REMIND_WITHIN = 36 * HOUR;

function recipients(members: Member[], skip?: MemberId): Member[] {
  return members.filter((m) => m.id !== skip);
}

/** Close everything that is past its deadline. */
export function closeDue(group: Group, now: number, opts: AutomationOptions): Action[] {
  const actions: Action[] = [];
  const entries: LogEntry[] = [];
  const everyone = opts.quiet ? 0 : recipients(group.members, opts.skip).length;
  const sys = { actor: SYSTEM, at: now };

  for (const card of group.cards) {
    if (card.closedAt !== undefined || card.closesAt === undefined || card.closesAt > now) continue;

    if (card.kind === "poll") {
      actions.push({ ...sys, type: "poll.close", cardId: card.id });
      const leaders = pollLeaders(card);
      const entry = { id: opts.newId(), at: now, kind: "result" as const, emails: everyone, cardId: card.id };

      if (leaders.length === 0) {
        entries.push({ ...entry, text: `Closed "${card.title}" with no votes` });
      } else if (leaders.length === 1) {
        const others = pollTally(card)
          .filter((t) => t.id !== leaders[0].id)
          .map((t) => t.count);
        const runnerUp = Math.max(0, ...others);
        entries.push({
          ...entry,
          text: `${leaders[0].label} wins, ${leaders[0].count} to ${runnerUp} on "${card.title}"`,
        });
      } else {
        // A tie becomes a wheel.
        const wheel: WheelCard = {
          id: opts.newId(),
          kind: "wheel",
          title: `Tiebreak: ${card.title}`,
          plan: card.plan,
          createdBy: SYSTEM,
          createdAt: now,
          names: leaders.map((l) => l.label),
        };
        actions.push({ ...sys, type: "cards.post", cards: [wheel] });
        entries.push({
          ...entry,
          text: `"${card.title}" tied at ${leaders[0].count} each, so it's a wheel now`,
          cardId: wheel.id,
        });
      }
    }

    if (card.kind === "when") {
      actions.push({ ...sys, type: "when.close", cardId: card.id });
      const best = whenBest(card);
      entries.push({
        id: opts.newId(),
        at: now,
        kind: "result",
        emails: everyone,
        cardId: card.id,
        text: best
          ? `${best.label} works best for "${card.title}", ${best.count} of ${group.members.length} can make it`
          : `Closed "${card.title}" with no answers`,
      });
    }
  }

  if (entries.length) actions.push({ ...sys, type: "log.add", entries });
  return actions;
}

/** Nudge only the people who haven't answered, at most once a day per card. */
function nudges(group: Group, now: number, opts: AutomationOptions): Action[] {
  const actions: Action[] = [];
  const entries: LogEntry[] = [];
  const sys = { actor: SYSTEM, at: now };

  for (const card of group.cards) {
    if (!NUDGE_KINDS.has(card.kind) || isDone(card, now)) continue;
    if (card.closesAt !== undefined && card.closesAt <= now) continue;
    if (card.nudgedAt !== undefined && now - card.nudgedAt < NUDGE_EVERY) continue;
    const waiting = recipients(waitingOn(card, group.members), opts.skip);
    if (waiting.length === 0) continue;

    actions.push({ ...sys, type: "card.nudged", cardId: card.id });
    entries.push({
      id: opts.newId(),
      at: now,
      kind: "nudge",
      emails: waiting.length,
      cardId: card.id,
      text: `Nudged ${listNames(waiting.map((m) => m.short))} on "${card.title}"`,
    });
  }

  if (entries.length) actions.push({ ...sys, type: "log.add", entries });
  return actions;
}

/** The day before an event: when it is, and what still needs someone. */
function reminders(group: Group, now: number, opts: AutomationOptions): Action[] {
  const actions: Action[] = [];
  const entries: LogEntry[] = [];
  const sys = { actor: SYSTEM, at: now };

  for (const card of group.cards) {
    if (card.kind !== "countdown" || card.remindedAt !== undefined) continue;
    const until = card.at - now;
    if (until <= 0 || until > REMIND_WITHIN) continue;

    const open = group.cards
      .filter((c) => c.plan && c.plan === card.plan)
      .reduce((n, c) => {
        if (c.kind === "bring") return n + c.items.filter((i) => !i.by).length;
        if (c.kind === "todos") return n + c.items.filter((i) => !i.done && !i.by).length;
        return n;
      }, 0);
    const tail =
      open === 0 ? "" : ` ${open} ${open === 1 ? "thing still needs" : "things still need"} someone.`;

    actions.push({ ...sys, type: "card.reminded", cardId: card.id });
    entries.push({
      id: opts.newId(),
      at: now,
      kind: "reminder",
      emails: recipients(group.members, opts.skip).length,
      cardId: card.id,
      text: `Reminder: ${card.title} is ${fmtDate(card.at)} at ${fmtClock(card.at)}.${tail}`,
    });
  }

  if (entries.length) actions.push({ ...sys, type: "log.add", entries });
  return actions;
}

/**
 * One pass of the automations: results first (so a closed poll isn't nudged),
 * then nudges, then reminders. On a server this runs every 15 minutes.
 */
export function chase(group: Group, now: number, opts: AutomationOptions): Action[] {
  return [...closeDue(group, now, opts), ...nudges(group, now, opts), ...reminders(group, now, opts)];
}

function answeredLabel(card: Card, members: Member[]): string {
  const total = members.length;
  const answered = total - waitingOn(card, members).length;
  const verb = card.kind === "poll" ? "voted" : "answered";
  return `${answered} of ${total} ${verb}`;
}

/** The weekly recap: what got decided, what's next, and who still owes an answer. */
export function recap(group: Group, now: number, opts: AutomationOptions): Action[] {
  const weekAgo = now - 7 * DAY;
  const lines: string[] = [];

  const decided = group.cards.filter(
    (c) => c.closedAt !== undefined && c.closedAt >= weekAgo && (c.kind === "poll" || c.kind === "when" || c.kind === "wheel"),
  );
  let headlineWinner: string | undefined;
  for (const card of decided.slice(0, 2)) {
    let winner: string | undefined;
    if (card.kind === "poll") winner = card.options.find((o) => o.id === card.winnerId)?.label;
    if (card.kind === "when") winner = whenBest(card)?.label;
    if (card.kind === "wheel") winner = card.result;
    if (!winner) continue;
    headlineWinner ??= winner;
    lines.push(`Decided: ${winner} for "${card.title}"`);
  }

  const next = group.cards
    .filter((c) => c.kind === "countdown" && c.at > now)
    .sort((a, b) => (a.kind === "countdown" && b.kind === "countdown" ? a.at - b.at : 0))[0];
  if (next && next.kind === "countdown") {
    lines.push(`Next up: ${next.title}, ${fmtDate(next.at)} at ${fmtTime(next.at)}`);
  }

  const open = group.cards.filter(
    (c) => NUDGE_KINDS.has(c.kind) && !isDone(c, now) && waitingOn(c, group.members).length > 0,
  );
  if (open.length) {
    const first = open[0];
    const more = open.length > 1 ? `, plus ${open.length - 1} more` : "";
    lines.push(`Still open: "${first.title}" (${answeredLabel(first, group.members)})${more}`);

    const owes = new Map<MemberId, number>();
    for (const card of open) {
      for (const m of waitingOn(card, group.members)) owes.set(m.id, (owes.get(m.id) ?? 0) + 1);
    }
    const top = group.members
      .filter((m) => owes.has(m.id))
      .sort((a, b) => owes.get(b.id)! - owes.get(a.id)!)
      .slice(0, 3)
      .map((m) => `${m.short} (${owes.get(m.id)})`);
    lines.push(`Still owes an answer: ${top.join(", ")}`);
  }

  const unclaimed = group.cards.reduce((n, c) => {
    if (c.kind === "bring") return n + c.items.filter((i) => !i.by).length;
    if (c.kind === "todos") return n + c.items.filter((i) => !i.done && !i.by).length;
    return n;
  }, 0);
  if (unclaimed) {
    lines.push(`${unclaimed} ${unclaimed === 1 ? "job still needs" : "jobs still need"} someone`);
  }

  if (lines.length === 0) lines.push("A quiet week. Nothing is waiting on anyone.");

  const bits: string[] = [];
  if (headlineWinner) bits.push(`${headlineWinner} won`);
  if (next) bits.push(`${next.title.toLowerCase()} is next`);
  if (bits.length === 0) bits.push(open.length ? `${open.length} cards still open` : "all caught up");

  const entry: LogEntry = {
    id: opts.newId(),
    at: now,
    kind: "recap",
    emails: recipients(group.members, opts.skip).length,
    text: `Weekly recap: ${bits.join(", ")}`,
    lines: lines.slice(0, 5),
  };
  return [{ actor: SYSTEM, at: now, type: "log.add", entries: [entry] }];
}

export interface LogStats {
  nudges: number;
  closed: number;
  reminders: number;
  emails: number;
}

export function logStats(log: LogEntry[], now: number, windowMs = 7 * DAY): LogStats {
  const recent = log.filter((e) => e.at >= now - windowMs);
  return {
    nudges: recent.filter((e) => e.kind === "nudge").reduce((n, e) => n + e.emails, 0),
    closed: recent.filter((e) => e.kind === "result").length,
    reminders: recent.filter((e) => e.kind === "reminder").length,
    emails: recent.reduce((n, e) => n + e.emails, 0),
  };
}
