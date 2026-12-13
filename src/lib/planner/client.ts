import { API_URL } from "../api";
import type { Group } from "../types";
import { answersFromText, boardFor } from "./answers";
import { planFromText } from "./rules";
import type { Answer, PlanDraft, PlanRequest, PlanResponse } from "./schema";

function utcOffset(date: Date): string {
  const minutes = -date.getTimezoneOffset();
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}

export interface Understood {
  /** New cards to make. */
  plan: PlanDraft;
  /** Things to do on cards that already exist. */
  answers: Answer[];
  source: "ai" | "rules";
}

/**
 * Work out what a sentence means for this group: new cards, answers on
 * existing cards, or both. Asks the server's AI first and falls back to the
 * rules in the browser, where the user's own clock and timezone are right
 * there. It never throws.
 */
export async function understand(text: string, group: Group): Promise<Understood> {
  const sentence = text.slice(0, 400);
  const date = new Date();
  const members = group.members.map((m) => m.short);
  try {
    const board = boardFor(group, date.getTime());
    const body: PlanRequest = {
      text: sentence,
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
      currency: group.currency,
      board: board.length ? board : undefined,
    };
    const res = await fetch(`${API_URL}/api/plan`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
    if (res.ok) {
      const data = (await res.json()) as PlanResponse;
      const answers = data.answers ?? [];
      if (data.plan && (data.plan.cards.length > 0 || answers.length > 0)) {
        return { plan: data.plan, answers, source: "ai" };
      }
    }
  } catch {
    // Offline or the planner is down: the rules below still work.
  }

  // Without AI, an answer is only taken when it is clear which card was meant.
  const answers = answersFromText(sentence, group, date.getTime());
  if (answers.length > 0) return { plan: { plan: null, cards: [] }, answers, source: "rules" };
  return { plan: planFromText(sentence, { now: date.getTime(), members }), answers: [], source: "rules" };
}
