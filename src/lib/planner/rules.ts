import { plainAmounts } from "../money";
import { parseWhen, upcomingDays, upcomingWeekends, type ParsedWhen } from "./dates";
import type { Draft, PlanDraft } from "./schema";

/**
 * The rule-based planner. It turns one sentence into draft cards with no AI
 * at all, so the app works offline, in tests, and when no model is set up.
 * The AI planner (api/plan) produces the same PlanDraft shape.
 */

export interface RulesContext {
  now: number;
  /** First names of the group's members. */
  members: string[];
}

type Category = "meal" | "potluck" | "trip" | "outdoor" | "movie" | "night" | "work" | "other";

interface EventInfo {
  name: string;
  category: Category;
  hour: number;
  minute?: number;
}

const EVENTS: [RegExp, Omit<EventInfo, "name"> & { name?: string }][] = [
  [/\b(dinner|supper)\b/i, { name: "dinner", category: "meal", hour: 19 }],
  [/\blunch\b/i, { name: "lunch", category: "meal", hour: 12, minute: 30 }],
  [/\bbrunch\b/i, { name: "brunch", category: "meal", hour: 11 }],
  [/\bbreakfast\b/i, { name: "breakfast", category: "meal", hour: 9 }],
  [/\b(bbq|barbecue|cookout)\b/i, { name: "BBQ", category: "potluck", hour: 17 }],
  [/\bpotluck\b/i, { name: "potluck", category: "potluck", hour: 18 }],
  [/\bpicnic\b/i, { name: "picnic", category: "potluck", hour: 13 }],
  [/\bmovie(?: night)?\b/i, { name: "movie night", category: "movie", hour: 20 }],
  [/\bgame night\b/i, { name: "game night", category: "night", hour: 19 }],
  [/\b(?:birthday|bday)(?: party)?\b/i, { name: "birthday", category: "potluck", hour: 19 }],
  [/\bparty\b/i, { name: "party", category: "potluck", hour: 19 }],
  [/\b(hike|hiking)\b/i, { name: "hike", category: "outdoor", hour: 9 }],
  [/\b(?:[a-z]+ )?(?:road ?trip|trip|getaway)\b/i, { category: "trip", hour: 9 }],
  [/\bcamping\b/i, { name: "camping trip", category: "trip", hour: 9 }],
  [/\bdrinks\b/i, { name: "drinks", category: "night", hour: 19 }],
  [/\bcoffee\b/i, { name: "coffee", category: "other", hour: 10 }],
  [/\b(meeting|standup|sync|offsite|retro)\b/i, { category: "work", hour: 10 }],
];

const BRING_DEFAULTS: Record<Category, string[]> = {
  meal: ["Drinks", "Dessert", "Plates and cups"],
  potluck: ["Drinks", "Snacks", "Dessert", "Plates and cups", "Speaker"],
  trip: ["Snacks", "Cooler", "First aid kit", "Speaker"],
  outdoor: ["Water", "Snacks", "Sunscreen"],
  movie: ["Popcorn", "Drinks", "Snacks"],
  night: ["Drinks", "Snacks"],
  work: [],
  other: ["Drinks", "Snacks"],
};

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const tidy = (s: string) => s.trim().replace(/\s+/g, " ");
const words = (s: string) => (s ? s.split(/\s+/).length : 0);

function findEvent(text: string): EventInfo | undefined {
  for (const [re, info] of EVENTS) {
    const match = text.match(re);
    if (!match) continue;
    const found = tidy(match[0].toLowerCase()).replace(/^(a|the|our|my|this|that|next) /, "");
    return { name: info.name ?? found, category: info.category, hour: info.hour, minute: info.minute };
  }
  return undefined;
}

/** "Saturday dinner", "Dinner tonight", "Lake trip". */
function planName(event: EventInfo | undefined, when: ParsedWhen): string | null {
  if (!event) return null;
  const word = when.dayWord;
  if (!word) return cap(event.name);
  if (word === "tonight" || word === "today" || word === "tomorrow") return `${cap(event.name)} ${word}`;
  return `${word} ${event.name}`;
}

const DAY_WORDS =
  "today|tonight|tomorrow|tmrw|sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|weekend";
const TRAILING_TIME = new RegExp(
  `\\s+(?:(?:on|at|this|next|for|by)\\s+)*(?:${DAY_WORDS}|\\d{1,2}(?:[:.]\\d{2})?\\s*(?:am|pm)?)\\b.*$`,
  "i",
);
const LEAD_VERB = /^(plan|poll|vote|organi[sz]e|set ?up|schedule|arrange|book|create|make|add|start|spin|pick)\b/i;
const FILLER =
  /^(should we|shall we|do we|do you|we|let'?s|either|maybe|how about|what about|go for|go to|go|get|eat|have|do|want|you|guys|the|a|an|some|is it|it'?s|between)\s+/i;

function cleanOption(raw: string): string {
  let s = tidy(raw).replace(/^[\s:,\-–—]+|[\s:,\-–—?!.]+$/g, "");
  s = s.replace(TRAILING_TIME, "");
  if (LEAD_VERB.test(s)) return "";
  s = s.replace(/\s+for\s+.+$/i, "");
  for (let i = 0; i < 6 && FILLER.test(s); i++) s = s.replace(FILLER, "");
  s = tidy(s);
  if (!s || words(s) > 5) return "";
  return cap(s);
}

function unique(list: string[]): string[] {
  const seen = new Set<string>();
  return list.filter((item) => {
    const key = item.toLowerCase();
    if (!item || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** "Thai or pizza", "pizza, tacos or sushi", "Dune vs Past Lives". */
export function extractOptions(text: string): string[] {
  const src = text.includes(":") ? text.slice(text.indexOf(":") + 1) : text;
  const hasOr = /\bor\b|\bvs\.?\b/i;
  if (!hasOr.test(src)) return [];
  const chunk = src.split(/[.?!;]/).find((c) => hasOr.test(c)) ?? src;
  const parts = unique(chunk.split(/,|\bor\b|\bvs\.?(?=\s)/i).map(cleanOption));
  return parts.length >= 2 ? parts.slice(0, 8) : [];
}

/** Items in a list after a colon: "to-dos: book the cabin, rent kayaks". */
function listAfterColon(text: string): string[] {
  if (!text.includes(":")) return [];
  const rest = text.slice(text.indexOf(":") + 1);
  return unique(
    rest
      .split(/,|;|\band\b/i)
      .map((s) => cap(tidy(s).replace(/[.?!]+$/, "")))
      .filter((s) => s && words(s) <= 8),
  ).slice(0, 12);
}

function asQuestion(text: string): string {
  const s = tidy(text).replace(/[.!?]+$/, "");
  return `${cap(s)}?`.slice(0, 100);
}

function stripLead(text: string): string {
  return tidy(text)
    .replace(/^(please\s+)?(can you |could you |can we |let'?s )?/i, "")
    .replace(
      /^(start|set ?up|create|make|add|begin|kick off|do|open|post)\s+(a|an|the|our|us a)?\s*/i,
      "",
    )
    .replace(/[.!]+$/, "");
}

function parseExpenses(text: string, members: string[]): { label: string; amount: number; paidBy: string | null }[] {
  const out: { label: string; amount: number; paidBy: string | null }[] = [];
  const re =
    /(?:\b([A-Za-z]+)\s+paid\s+)?\$\s?(\d+(?:\.\d{1,2})?)(?:\s+(?:for|on)\s+(?:the\s+)?([A-Za-z][A-Za-z' ]{1,28}?))?(?=\s*(?:,|;|\.|\band\b|$))/gi;
  // "Split the cabin: $240" names the cost before the amount.
  const subject = text.match(
    /\bsplit\s+(?:the\s+|our\s+)?(?:cost\s+of\s+(?:the\s+)?)?([A-Za-z][A-Za-z' ]{1,28}?)\s*[:,]?\s*\$/i,
  )?.[1];
  for (const m of text.matchAll(re)) {
    const amount = Number(m[2]);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const payer = m[1] && members.find((name) => name.toLowerCase() === m[1].toLowerCase());
    const label = m[3] ?? (out.length === 0 ? subject : undefined);
    out.push({ label: label ? cap(tidy(label)) : "Shared cost", amount, paidBy: payer ?? null });
  }
  return out.slice(0, 12);
}

function parseStops(text: string): { time: string; label: string }[] {
  const out: { time: string; label: string }[] = [];
  for (const raw of text.includes(":") && !/\d:\d/.test(text.split(":")[0]) ? text.slice(text.indexOf(":") + 1).split(/,|;/) : text.split(/,|;/)) {
    const part = tidy(raw);
    const m = part.match(/^(\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?)\s+(.+)$/i);
    if (!m) continue;
    const t = m[1].replace(".", ":").replace(/\s+/g, "").toUpperCase();
    const time = /AM|PM/.test(t) ? t.replace(/(AM|PM)/, " $1").replace(/^(\d{1,2}) /, "$1:00 ") : t;
    out.push({ time, label: cap(m[2].replace(/[.!]+$/, "")) });
  }
  return out.slice(0, 12);
}

interface Parsed {
  plan: string | null;
  cards: Draft[];
  /** True when nothing matched and we fell back to a note or question. */
  fallback: boolean;
}

function parseClause(input: string, ctx: RulesContext): Parsed {
  const text = tidy(input);
  const lower = text.toLowerCase();
  const event = findEvent(text);
  const when = parseWhen(text, ctx.now, event?.hour ?? 19, event?.minute ?? 0);
  const plan = planName(event, when);
  const options = extractOptions(text);
  const one = (card: Draft, withPlan = false): Parsed => ({
    plan: withPlan ? plan : null,
    cards: [card],
    fallback: false,
  });

  // Explicit prefixes first: "poll: ...", "note: ...", "ask: ...".
  let m = text.match(/^(?:poll|vote)\b[\s:–—-]*(.*)$/i);
  if (m) {
    const rest = tidy(m[1]);
    if (options.length >= 2) {
      return one({ kind: "poll", title: pollTitle(options, event), options, closesAt: null }, true);
    }
    return one({ kind: "poll", title: asQuestion(rest || "Yes or no"), options: ["Yes", "No"], closesAt: null });
  }

  m = text.match(/^(?:note|fyi|psa|heads[- ]up|reminder|announcement)\b[\s:,–—-]*(.+)$/i);
  if (m) {
    const rest = tidy(m[1]);
    const split = rest.match(/^([^:]{3,40}):\s*(.+)$/);
    return one({
      kind: "note",
      title: split ? cap(split[1]) : "Heads up",
      body: cap(split ? split[2] : rest),
    });
  }

  m = text.match(/^(?:ask(?: everyone| the group)?|question)\b[\s:,–—-]*(.+)$/i);
  if (m) return one({ kind: "question", title: asQuestion(m[1]) });

  // A web address anywhere in the sentence is a link card.
  const address = text.match(/\b(?:https?:\/\/|www\.)[^\s,]+/i)?.[0];
  if (address) {
    const rest = tidy(text.replace(address, " ").replace(/^(?:link|url|site|website)\b[\s:,–—-]*/i, ""));
    const host = address.replace(/^https?:\/\//i, "").replace(/^www\./i, "").split(/[/?#]/)[0];
    return one({ kind: "link", title: rest ? cap(rest.replace(/[:\-–—\s]+$/, "")).slice(0, 80) : cap(host), url: address, note: null });
  }

  m = text.match(
    /^(?:place|location|address|venue|where|meet(?:ing)?(?: up)?(?: point| spot)?|we(?:'re| are) meeting)\b[\s:,–—-]*(?:is |at |@ )?(.+)$/i,
  );
  if (m && !text.endsWith("?")) {
    return one({ kind: "place", title: "Where we're meeting", address: cap(tidy(m[1])), note: null });
  }

  if (
    /\b(car ?pool(?:ing)?|ride ?share|rides?\b|lifts?\b|who can drive|who (?:has|have) (?:a car|space|room|seats?)|need a (?:ride|lift)|seats? (?:left|free|available))/i.test(lower) &&
    !/\b(wheel|spin|random)/i.test(lower)
  ) {
    return one({ kind: "rides", title: plan ? `Rides for ${plan}` : "Who's driving?" }, true);
  }

  if (/\b(chip(?:ping)? in|pitch(?:ing)? in|collect(?:ing|ion)?|pool (?:money|funds|cash)|gift fund|fundrais\w*|kitty|whip[- ]?round)\b/i.test(lower)) {
    const amount = lower.match(/\$\s?(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s?(?:dollars|bucks|usd)\b/);
    const goal = amount ? Number((amount[1] ?? amount[2]).replace(",", ".")) : 50;
    const target = lower.match(/\bfor (?:the |a |an |our )?([a-z][a-z' ]{1,40}?)(?:\s*[,.?!:]|\s+\$|$)/)?.[1];
    return one({ kind: "chipin", title: target ? `Chip in for ${tidy(target)}` : "Chip in", goal }, true);
  }

  if (/\b(split|settle up|who owes|owes?|expenses?|costs?|venmo)\b/i.test(lower)) {
    return one(
      {
        kind: "split",
        title: plan ? `${cap(plan)} costs` : "Split the costs",
        expenses: parseExpenses(text, ctx.members),
      },
      true,
    );
  }

  if (
    /\b(wheel|spin|draw straws|random(?:ly)?|pick (?:someone|somebody|one of us|a name|a person))\b/i.test(lower) ||
    /\bwho(?:'s| is| will be| has to| gets to| should)\s+(?:driving|drive|paying|pay|cooking|cook|hosting|host|buying|buy|going first|doing the dishes|do the dishes|picking|pick|on)\b/i.test(lower)
  ) {
    const isQuestion = /^who\b/i.test(text) || text.endsWith("?");
    const custom = options.length >= 2;
    return one(
      {
        kind: "wheel",
        title: isQuestion ? asQuestion(stripLead(text)) : custom ? "Spin for it" : "Who's it going to be?",
        source: custom ? "custom" : /\b(going|coming|said yes|who'?s in)\b/i.test(lower) ? "going" : "members",
        names: custom ? options : [],
      },
      true,
    );
  }

  if (/\b(countdown|count down|days? (?:until|till|to)|how long (?:until|till))\b/i.test(lower) && when.at) {
    return one(
      { kind: "countdown", title: plan ?? "The big day", at: new Date(when.at).toISOString(), label: null },
      true,
    );
  }

  if (
    /\b(when works|when (?:can|are|is) (?:everyone|we|you|people|y'?all)|which (?:day|date|weekend|night|time)s?|what (?:day|date|time|weekend|night)s?|find (?:a|the|us a) (?:day|date|time|weekend|night|slot)|best (?:day|date|time|weekend))\b/i.test(
      lower,
    )
  ) {
    const weekend = /\bweekend/i.test(lower);
    const slots = options.length >= 2 ? options : weekend ? upcomingWeekends(ctx.now) : upcomingDays(ctx.now);
    const target = event?.name ?? lower.match(/\bfor (?:the |our |a )?([a-z][a-z ]{1,24}?)(?:\s+and\b|[,.?!]|$)/)?.[1];
    return {
      plan: plan ?? (target ? cap(tidy(target)) : null),
      cards: [
        {
          kind: "when",
          title: `Which ${weekend ? "weekend" : "day"} works${target ? ` for ${/^(dinner|lunch|brunch|breakfast|drinks|coffee)$/.test(target) ? "" : "the "}${tidy(target)}` : ""}?`,
          slots,
          closesAt: null,
        },
      ],
      fallback: false,
    };
  }

  if (
    /\b(who(?:'s| is| else is)?\s+(?:in|coming|down|up|joining|free|around|going)|anyone (?:in|down|up|free|want|keen)|rsvp|head ?count|count me in|are (?:you|we) (?:all )?(?:in|coming))\b/i.test(
      lower,
    )
  ) {
    return one({ kind: "rsvp", title: asQuestion(stripLead(text)) }, true);
  }

  if (/\b(bring list|bringing|potluck list|who(?:'s| is) bringing|what (?:should|do) (?:we|i) bring|bring)\b/i.test(lower)) {
    const listed = listAfterColon(text);
    return one(
      {
        kind: "bring",
        title: "What are we bringing?",
        items: listed.length ? listed : BRING_DEFAULTS[event?.category ?? "other"],
      },
      true,
    );
  }

  if (/\b(to-?dos?|tasks?|checklist|chores|things to do|before we go)\b/i.test(lower)) {
    const head = text.includes(":") ? stripLead(text.slice(0, text.indexOf(":"))) : "";
    const named = head && !/^(to-?dos?|tasks?|checklist|chores)$/i.test(head) ? cap(head) : "";
    return one({ kind: "todos", title: named || (plan ? `${cap(plan)} to-dos` : "To-dos"), items: listAfterColon(text) }, true);
  }

  if (/\b(itinerary|schedule|agenda|run of show|timeline)\b/i.test(lower)) {
    return one({ kind: "itinerary", title: plan ?? "The plan", stops: parseStops(text) }, true);
  }

  if (/\b(challenge|streak|check-?ins?|every ?day|daily)\b/i.test(lower)) {
    const n = lower.match(/(\d{1,2})[- ]?days?/);
    const days = n ? Number(n[1]) : /\bmonth\b/.test(lower) ? 30 : /\b(two|2) weeks\b/.test(lower) ? 14 : 7;
    return one({
      kind: "checkin",
      title: cap(stripLead(text)).slice(0, 80),
      days: Math.min(31, Math.max(2, days)),
    });
  }

  if (/\b(photos?|pics|pictures|camera roll|album|photo wall)\b/i.test(lower)) {
    return one({ kind: "photos", title: cap(stripLead(text)).slice(0, 80), prompt: "Dump your camera roll here." });
  }

  // A whole plan from one sentence: poll + who's in + bring list + countdown.
  const isPlan = /^(plan|organi[sz]e|set ?up|arrange|schedule|let'?s (?:do|have|plan|get|go|grab))\b/i.test(lower);
  if ((isPlan && event) || (event && (when.hasDay || when.hasTime))) {
    const name = plan ?? cap(event!.name);
    const cards: Draft[] = [];
    if (options.length >= 2) {
      cards.push({ kind: "poll", title: pollTitle(options, event), options, closesAt: null });
    }
    cards.push({ kind: "rsvp", title: `Who's in for ${rsvpPhrase(event!, when)}?` });
    const bring = BRING_DEFAULTS[event!.category];
    if (bring.length) cards.push({ kind: "bring", title: "What are we bringing?", items: bring });
    if (when.at) {
      cards.push({ kind: "countdown", title: name, at: new Date(when.at).toISOString(), label: "Admit everyone" });
    }
    return { plan: name, cards, fallback: false };
  }

  if (options.length >= 2) {
    return one({ kind: "poll", title: pollTitle(options, event), options, closesAt: null }, true);
  }

  if (text.endsWith("?")) {
    return { plan: null, cards: [{ kind: "question", title: asQuestion(text) }], fallback: true };
  }

  return { plan: null, cards: [{ kind: "note", title: "Heads up", body: cap(text) }], fallback: true };
}

function pollTitle(options: string[], event: EventInfo | undefined): string {
  if (event?.category === "meal") return "Where should we eat?";
  if (event?.category === "movie") return "What should we watch?";
  const lowered = options.map((o, i) => (i === 0 ? o : o[0].toLowerCase() + o.slice(1)));
  const joined =
    lowered.length === 2
      ? lowered.join(" or ")
      : `${lowered.slice(0, -1).join(", ")} or ${lowered[lowered.length - 1]}`;
  return `${joined}?`.slice(0, 100);
}

function rsvpPhrase(event: EventInfo, when: ParsedWhen): string {
  const word = when.dayWord;
  if (!word) return event.name;
  if (word === "tonight" || word === "today" || word === "tomorrow") return `${event.name} ${word}`;
  return `${word} ${event.name}`;
}

// "…and split the cabin", "…then spin for who drives": a second ask in one sentence.
const SECOND_ASK =
  /\s*(?:;|\.\s+|,?\s+and then\s+|,?\s+then\s+|,?\s+and\s+(?=(?:also\s+)?(?:split|spin|pick|find|make|add|start|set|poll|ask|remind|note|who|plan|create|count|chip|collect|carpool|meet)\b))\s*/i;

export function planFromText(input: string, ctx: RulesContext): PlanDraft {
  // Amounts are numbers in whatever currency the group uses, however they were written.
  const text = tidy(plainAmounts(input)).slice(0, 400);
  if (!text) return { plan: null, cards: [] };

  const parts = text.split(SECOND_ASK).map(tidy).filter(Boolean);
  if (parts.length > 1) {
    const parsed = parts.map((p) => parseClause(p, ctx));
    if (parsed.every((p) => !p.fallback)) {
      return {
        plan: parsed.find((p) => p.plan)?.plan ?? null,
        cards: parsed.flatMap((p) => p.cards).slice(0, 6),
      };
    }
  }

  const whole = parseClause(text, ctx);
  return { plan: whole.plan, cards: whole.cards.slice(0, 6) };
}
