import { z } from "zod";

/**
 * A draft is what the planner (AI or rules) proposes. It only holds words:
 * titles, option labels, dates. It never holds ids, votes or member ids.
 * Code turns a draft into real cards in materialize.ts, so the model can't
 * invent a person or write state it shouldn't.
 */

const title = z.string().min(1).max(120);
const items = z.array(z.string().min(1).max(80)).max(12);

export const draftSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("poll"),
    title,
    options: items.describe("2 to 8 short option labels"),
    closesAt: z.string().nullable().describe("ISO 8601 date-time when voting closes, or null"),
  }),
  z.object({
    kind: z.literal("when"),
    title,
    slots: items.describe("2 to 8 candidate dates or times, e.g. 'Sat, Dec 19'"),
    closesAt: z.string().nullable(),
  }),
  z.object({
    kind: z.literal("wheel"),
    title,
    source: z
      .enum(["members", "going", "custom"])
      .describe("members = everyone in the group, going = people who said yes, custom = use names"),
    names: items.describe("Only used when source is custom. Never put group members here."),
  }),
  z.object({ kind: z.literal("rsvp"), title }),
  z.object({
    kind: z.literal("countdown"),
    title,
    at: z.string().describe("ISO 8601 date-time of the event"),
    label: z.string().max(40).nullable(),
  }),
  z.object({ kind: z.literal("bring"), title, items }),
  z.object({ kind: z.literal("todos"), title, items }),
  z.object({
    kind: z.literal("itinerary"),
    title,
    stops: z
      .array(z.object({ time: z.string().max(20), label: z.string().min(1).max(80) }))
      .max(12),
  }),
  z.object({
    kind: z.literal("split"),
    title,
    expenses: z
      .array(
        z.object({
          label: z.string().min(1).max(60),
          amount: z.number().describe("Amount in dollars"),
          paidBy: z.string().nullable().describe("First name of the member who paid, or null"),
        }),
      )
      .max(12),
  }),
  z.object({ kind: z.literal("note"), title, body: z.string().min(1).max(400) }),
  z.object({ kind: z.literal("question"), title }),
  z.object({ kind: z.literal("checkin"), title, days: z.number().int().min(2).max(31) }),
  z.object({ kind: z.literal("photos"), title, prompt: z.string().max(80).nullable() }),
]);

export const planSchema = z.object({
  plan: z
    .string()
    .max(40)
    .nullable()
    .describe("Short name shared by cards for the same event, e.g. 'Saturday dinner'. Null for a single card."),
  cards: z.array(draftSchema).max(6),
});

export type Draft = z.infer<typeof draftSchema>;
export type DraftKind = Draft["kind"];
export type PlanDraft = z.infer<typeof planSchema>;

export const planRequestSchema = z.object({
  text: z.string().min(1).max(400),
  /** The user's local date and time in words, e.g. "Sunday, December 13, 2026, 4:45 PM". */
  nowLocal: z.string().max(80),
  /** The user's UTC offset, e.g. "+05:30". */
  utcOffset: z.string().regex(/^[+-]\d{2}:\d{2}$/),
  /** First names only. */
  members: z.array(z.string().max(40)).max(50),
});

export type PlanRequest = z.infer<typeof planRequestSchema>;

export interface PlanResponse {
  /** Null means "no AI here, use the rules planner in the browser". */
  plan: PlanDraft | null;
  /** Which planner wrote the draft. */
  source: "ai" | "rules";
}
