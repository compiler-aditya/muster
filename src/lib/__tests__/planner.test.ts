import { describe, expect, it } from "vitest";
import { materialize } from "../planner/materialize";
import { planFromText } from "../planner/rules";
import { demoGroup } from "../seed";

// Sunday, December 13, 2026, 4:00 PM local time.
const now = new Date(2026, 11, 13, 16, 0).getTime();
const members = ["You", "Sam", "Priya", "Jordan", "Mei", "Leo"];
const plan = (text: string) => planFromText(text, { now, members });
const kinds = (text: string) => plan(text).cards.map((c) => c.kind);

describe("rules planner", () => {
  it("turns one sentence into a whole plan", () => {
    const p = plan("Plan dinner Saturday at 7, Thai or pizza");
    expect(p.plan).toBe("Saturday dinner");
    expect(p.cards.map((c) => c.kind)).toEqual(["poll", "rsvp", "bring", "countdown"]);

    const poll = p.cards[0];
    expect(poll.kind === "poll" && poll.options).toEqual(["Thai", "Pizza"]);
    expect(poll.title).toBe("Where should we eat?");

    const countdown = p.cards[3];
    const at = countdown.kind === "countdown" ? new Date(countdown.at) : null;
    expect(at?.getDay()).toBe(6);
    expect(at?.getDate()).toBe(19);
    expect(at?.getHours()).toBe(19);
  });

  it("reads an explicit poll and drops the time words from options", () => {
    const p = plan("Poll: pizza or tacos tonight?");
    expect(p.cards).toHaveLength(1);
    expect(p.cards[0].kind === "poll" && p.cards[0].options).toEqual(["Pizza", "Tacos"]);
  });

  it("picks the right single card", () => {
    expect(kinds("Who's in for hiking Sunday?")).toEqual(["rsvp"]);
    expect(kinds("Spin the wheel: who's driving?")).toEqual(["wheel"]);
    expect(kinds("Who's driving to the lake?")).toEqual(["wheel"]);
    expect(kinds("Find a weekend for the lake")).toEqual(["when"]);
    expect(kinds("Split the cabin: $240")).toEqual(["split"]);
    expect(kinds("Note: bring a sleeping bag")).toEqual(["note"]);
    expect(kinds("Start a 7-day push-up challenge")).toEqual(["checkin"]);
    expect(kinds("To-dos: book the cabin, rent kayaks, buy firewood")).toEqual(["todos"]);
    expect(kinds("Best thing you ate this month?")).toEqual(["question"]);
    expect(kinds("Photos from last summer")).toEqual(["photos"]);
  });

  it("handles two asks in one sentence", () => {
    expect(kinds("Find a weekend for the lake and split the cabin")).toEqual(["when", "split"]);
  });

  it("never puts group members on a wheel itself", () => {
    const wheel = plan("Who's driving to the lake?").cards[0];
    expect(wheel.kind === "wheel" && wheel.source).toBe("members");
    expect(wheel.kind === "wheel" && wheel.names).toEqual([]);
  });

  it("parses the list after a colon", () => {
    const todos = plan("To-dos: book the cabin, rent kayaks, buy firewood").cards[0];
    expect(todos.kind === "todos" && todos.items).toEqual(["Book the cabin", "Rent kayaks", "Buy firewood"]);
  });

  it("reads amounts for a split", () => {
    const split = plan("Split the cabin: $240").cards[0];
    expect(split.kind === "split" && split.expenses).toEqual([{ label: "Cabin", amount: 240, paidBy: null }]);
  });

  it("falls back to a note instead of failing", () => {
    expect(kinds("see you all there")).toEqual(["note"]);
    expect(plan("   ").cards).toEqual([]);
  });
});

describe("materialize", () => {
  let n = 0;
  const ctx = { group: demoGroup(now), actor: "you", now, newId: () => `id${++n}` };

  it("fills wheels from the real member list", () => {
    const [wheel] = materialize(plan("Who's driving to the lake?"), ctx);
    expect(wheel.kind === "wheel" && wheel.names).toEqual(["You", "Sam", "Priya", "Jordan", "Mei", "Leo"]);
  });

  it("closes a plan's poll two hours before the event", () => {
    const cards = materialize(plan("Plan dinner Saturday at 7, Thai or pizza"), ctx);
    const poll = cards.find((c) => c.kind === "poll")!;
    const countdown = cards.find((c) => c.kind === "countdown")!;
    expect(countdown.kind === "countdown" && countdown.at - poll.closesAt!).toBe(2 * 60 * 60 * 1000);
    expect(cards.every((c) => c.plan === "Saturday dinner" && c.createdBy === "you")).toBe(true);
  });

  it("drops drafts that aren't valid", () => {
    const cards = materialize(
      { plan: null, cards: [{ kind: "poll", title: "Lonely", options: ["Only one"], closesAt: null }] },
      ctx,
    );
    expect(cards).toEqual([]);
  });
});
