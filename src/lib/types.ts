/**
 * The data model. A group has members, an ordered list of cards and a log of
 * what the automations did. Every change to a group is an Action (see
 * reducer.ts), so the same logic can run in the browser today and on a server
 * later.
 */

export type MemberId = string;

export interface Member {
  id: MemberId;
  name: string;
  /** First name, used in sentences ("Sam paid for kayaks"). */
  short: string;
  /** Avatar colour. */
  color: string;
}

export type CardKind =
  | "poll"
  | "when"
  | "wheel"
  | "rsvp"
  | "countdown"
  | "bring"
  | "todos"
  | "itinerary"
  | "split"
  | "note"
  | "question"
  | "checkin"
  | "photos";

interface CardBase {
  id: string;
  title: string;
  /** Cards drafted from one sentence share a plan name, e.g. "Saturday dinner". */
  plan?: string;
  createdBy: MemberId;
  createdAt: number;
  pinned?: boolean;
  /** When answers stop being accepted (polls, when-works). */
  closesAt?: number;
  closedAt?: number;
  /** Last time the automation nudged people about this card. */
  nudgedAt?: number;
  /** Last time the automation sent the day-before reminder for this card. */
  remindedAt?: number;
}

export interface Option {
  id: string;
  label: string;
}

export interface PollCard extends CardBase {
  kind: "poll";
  options: Option[];
  /** member -> option id */
  votes: Record<MemberId, string>;
  winnerId?: string;
}

export interface WhenCard extends CardBase {
  kind: "when";
  slots: Option[];
  /** member -> slot ids that work. An empty list means "none of these". */
  picks: Record<MemberId, string[]>;
}

export interface WheelCard extends CardBase {
  kind: "wheel";
  names: string[];
  result?: string;
  spunBy?: MemberId;
}

export type RsvpValue = "in" | "maybe" | "out";

export interface RsvpCard extends CardBase {
  kind: "rsvp";
  responses: Record<MemberId, RsvpValue>;
}

export interface CountdownCard extends CardBase {
  kind: "countdown";
  at: number;
  label?: string;
}

export interface BringItem {
  id: string;
  label: string;
  by?: MemberId;
}

export interface BringCard extends CardBase {
  kind: "bring";
  items: BringItem[];
}

export interface TodoItem {
  id: string;
  label: string;
  by?: MemberId;
  done: boolean;
}

export interface TodosCard extends CardBase {
  kind: "todos";
  items: TodoItem[];
}

export interface Stop {
  id: string;
  time: string;
  label: string;
}

export interface ItineraryCard extends CardBase {
  kind: "itinerary";
  stops: Stop[];
}

export interface Expense {
  id: string;
  by: MemberId;
  label: string;
  cents: number;
}

export interface SplitCard extends CardBase {
  kind: "split";
  expenses: Expense[];
}

export interface NoteCard extends CardBase {
  kind: "note";
  body: string;
  seenBy: MemberId[];
}

export interface QuestionCard extends CardBase {
  kind: "question";
  answers: Record<MemberId, string>;
}

export interface CheckinCard extends CardBase {
  kind: "checkin";
  /** First day of the challenge, as a local YYYY-MM-DD key. */
  startDay: string;
  days: number;
  /** member -> day keys they checked in on */
  checks: Record<MemberId, string[]>;
}

export interface Photo {
  id: string;
  src: string;
  caption?: string;
  by: MemberId;
}

export interface PhotosCard extends CardBase {
  kind: "photos";
  prompt?: string;
  photos: Photo[];
}

export type Card =
  | PollCard
  | WhenCard
  | WheelCard
  | RsvpCard
  | CountdownCard
  | BringCard
  | TodosCard
  | ItineraryCard
  | SplitCard
  | NoteCard
  | QuestionCard
  | CheckinCard
  | PhotosCard;

export type LogKind = "nudge" | "result" | "reminder" | "recap";

export interface LogEntry {
  id: string;
  at: number;
  kind: LogKind;
  text: string;
  /** How many emails this stood for. */
  emails: number;
  cardId?: string;
  /** Extra lines, used by the recap. */
  lines?: string[];
}

export interface Group {
  id: string;
  name: string;
  emoji: string;
  members: Member[];
  /** Which member is the person using this browser. */
  youId: MemberId;
  /** Display order. New cards go first. */
  cards: Card[];
  log: LogEntry[];
  demo?: boolean;
}
