import { addDays, atTime, fmtMonthDay, fmtDate, nextWeekday } from "../time";

const WEEKDAYS: [RegExp, number, string][] = [
  [/\bsun(?:day)?\b/i, 0, "Sunday"],
  [/\bmon(?:day)?\b/i, 1, "Monday"],
  [/\btue(?:s|sday)?\b/i, 2, "Tuesday"],
  [/\bwed(?:nesday)?\b/i, 3, "Wednesday"],
  [/\bthu(?:r|rs|rsday)?\b/i, 4, "Thursday"],
  [/\bfri(?:day)?\b/i, 5, "Friday"],
  [/\bsat(?:urday)?\b/i, 6, "Saturday"],
];

export interface ParsedWhen {
  /** Timestamp of the event, when a day or a time was found. */
  at?: number;
  /** "Saturday", "tonight", "tomorrow". */
  dayWord?: string;
  hasDay: boolean;
  hasTime: boolean;
}

const MORNING = /\b(breakfast|brunch|morning|sunrise|hike|hiking|run|coffee|a\.?m\.?)\b/i;

function readTime(text: string): { h: number; m: number } | undefined {
  if (/\bnoon\b/i.test(text)) return { h: 12, m: 0 };
  if (/\bmidnight\b/i.test(text)) return { h: 0, m: 0 };

  const match =
    text.match(/(?:\bat|@)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?(?![\d\w])/i) ??
    text.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)(?![\d\w])/i);
  if (!match) return undefined;

  let h = Number(match[1]);
  const m = match[2] ? Number(match[2]) : 0;
  if (h > 23 || m > 59) return undefined;
  const suffix = match[3]?.toLowerCase().replace(/\./g, "");

  if (suffix === "pm" && h < 12) h += 12;
  else if (suffix === "am" && h === 12) h = 0;
  else if (!suffix && h >= 1 && h <= 11) {
    // "at 7" means the evening unless the sentence is clearly about a morning.
    const morning = MORNING.test(text) || h >= 10;
    if (!morning) h += 12;
  }
  return { h, m };
}

/**
 * Pull a day and a time out of a sentence: "Saturday at 7", "tonight",
 * "tomorrow 8:30pm". `defaultHour` is used when only a day is given.
 */
export function parseWhen(text: string, now: number, defaultHour = 19, defaultMinute = 0): ParsedWhen {
  const lower = text.toLowerCase();
  const time = readTime(lower);

  let day: number | undefined;
  let dayWord: string | undefined;

  if (/\b(today|tonight|this evening|this afternoon)\b/.test(lower)) {
    day = atTime(now, 0);
    dayWord = /\btoday\b/.test(lower) ? "today" : "tonight";
  } else if (/\b(tomorrow|tmrw|tmr)\b/.test(lower)) {
    day = addDays(atTime(now, 0), 1);
    dayWord = "tomorrow";
  } else if (/\bthis weekend\b/.test(lower)) {
    day = nextWeekday(now, 6, 0);
    dayWord = "Saturday";
  } else {
    for (const [re, weekday, name] of WEEKDAYS) {
      if (!re.test(lower)) continue;
      day = nextWeekday(now, weekday, 0);
      dayWord = name;
      const isNext = new RegExp(`\\bnext\\s+${name.slice(0, 3)}`, "i").test(lower);
      if (isNext && day - atTime(now, 0) < 3 * 86_400_000) day = addDays(day, 7);
      break;
    }
  }

  if (day === undefined && !time) return { hasDay: false, hasTime: false };

  const h = time?.h ?? defaultHour;
  const m = time?.m ?? defaultMinute;
  let at = atTime(day ?? now, h, m);

  // Never land in the past: a bare time rolls to tomorrow, a weekday to next week.
  if (at <= now) {
    if (day === undefined || dayWord === "today" || dayWord === "tonight") at = atTime(addDays(now, 1), h, m);
    else if (dayWord !== "tomorrow") at = atTime(addDays(day, 7), h, m);
  }

  return { at, dayWord, hasDay: day !== undefined, hasTime: Boolean(time) };
}

/** The next few weekends, labelled like "Dec 19–20". */
export function upcomingWeekends(now: number, count = 3): string[] {
  const first = nextWeekday(now, 6, 2);
  return Array.from({ length: count }, (_, i) => {
    const sat = addDays(first, i * 7);
    const sun = addDays(sat, 1);
    const sameMonth = new Date(sat).getMonth() === new Date(sun).getMonth();
    return sameMonth
      ? `${fmtMonthDay(sat)}–${new Date(sun).getDate()}`
      : `${fmtMonthDay(sat)} – ${fmtMonthDay(sun)}`;
  });
}

/** The next few days, labelled like "Sat, Dec 19". */
export function upcomingDays(now: number, count = 4): string[] {
  return Array.from({ length: count }, (_, i) => fmtDate(addDays(atTime(now, 12), i + 1)));
}
