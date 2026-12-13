/** Small date helpers. Everything takes a timestamp so the logic stays testable. */

export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

const pad = (n: number) => String(n).padStart(2, "0");

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Midnight (local) of the given day key. */
export function fromDayKey(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
}

/** Same local clock time, n calendar days later (safe across DST changes). */
export function addDays(ms: number, n: number): number {
  const d = new Date(ms);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

/** The given local time on the same calendar day. */
export function atTime(ms: number, hours: number, minutes = 0): number {
  const d = new Date(ms);
  d.setHours(hours, minutes, 0, 0);
  return d.getTime();
}

/**
 * The next date that falls on `weekday` (0 = Sunday), at midnight.
 * `minDaysAhead` of 0 allows today.
 */
export function nextWeekday(now: number, weekday: number, minDaysAhead = 0): number {
  const start = atTime(now, 0);
  const today = new Date(start).getDay();
  let delta = (weekday - today + 7) % 7;
  if (delta < minDaysAhead) delta += 7;
  return addDays(start, delta);
}

const dShort = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
const dLong = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" });
const dMonthDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });
const dWeekday = new Intl.DateTimeFormat("en-US", { weekday: "long" });
const tShort = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

/** "Sat, Dec 19" */
export const fmtDate = (ms: number) => dShort.format(ms);
/** "Saturday, Dec 19" */
export const fmtLongDate = (ms: number) => dLong.format(ms);
/** "Dec 19" */
export const fmtMonthDay = (ms: number) => dMonthDay.format(ms);
/** "Saturday" */
export const fmtWeekday = (ms: number) => dWeekday.format(ms);
/** "7:00 PM" */
export const fmtTime = (ms: number) => tShort.format(ms);
/** "Sat, Dec 19, 5:00 PM" */
export const fmtDateTime = (ms: number) => `${fmtDate(ms)}, ${fmtTime(ms)}`;

/** "7" for 7:00 PM, "7:30" for 7:30 PM. Used in short sentences. */
export function fmtClock(ms: number): string {
  const d = new Date(ms);
  const h = d.getHours() % 12 || 12;
  return d.getMinutes() ? `${h}:${pad(d.getMinutes())}` : String(h);
}

export function ago(ms: number, now: number): string {
  const diff = Math.max(0, now - ms);
  if (diff < 90_000) return "just now";
  if (diff < HOUR) return `${Math.round(diff / MIN)} min ago`;
  if (diff < DAY) return `${Math.round(diff / HOUR)} h ago`;
  const days = Math.round(diff / DAY);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/** "Mei", "Mei and Leo", "Mei, Leo and Sam", "Mei, Leo and 2 others" */
export function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  if (names.length === 3) return `${names[0]}, ${names[1]} and ${names[2]}`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} others`;
}

export function money(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}
