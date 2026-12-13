import { planFromText } from "./rules";
import type { PlanDraft, PlanRequest, PlanResponse } from "./schema";

function utcOffset(date: Date): string {
  const minutes = -date.getTimezoneOffset();
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}

/**
 * Draft cards from a sentence. Asks the server's AI planner first and falls
 * back to the rules planner in the browser, where the user's own clock and
 * timezone are right there. It never throws.
 */
export async function draftFromText(
  text: string,
  members: string[],
): Promise<{ plan: PlanDraft; source: "ai" | "rules" }> {
  const date = new Date();
  try {
    const body: PlanRequest = {
      text: text.slice(0, 400),
      members,
      utcOffset: utcOffset(date),
      nowLocal: date.toLocaleString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
    };
    const res = await fetch("/api/plan", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    if (res.ok) {
      const data = (await res.json()) as PlanResponse;
      if (data.plan && data.plan.cards.length > 0) return { plan: data.plan, source: "ai" };
    }
  } catch {
    // Offline or the planner is down: the rules planner below still works.
  }
  return { plan: planFromText(text, { now: date.getTime(), members }), source: "rules" };
}
