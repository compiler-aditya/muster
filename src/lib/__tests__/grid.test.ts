import { describe, expect, it } from "vitest";
import { cardAt, columnsFor, columnWidth, flow, GAP, MAX_COLUMNS, MIN_CARD, moveBefore } from "../grid";
import { applyDraft, toDraft } from "../planner/edit";
import { cleanUrl, materialize } from "../planner/materialize";
import { planFromText } from "../planner/rules";
import { reduce, type Action, type ActionBody } from "../reducer";
import { demoGroup } from "../seed";
import { isDone, needsYou } from "../selectors";
import type { Card, ChipinCard, Group, PollCard, RidesCard, TodosCard } from "../types";

const now = new Date(2026, 11, 14, 16, 0).getTime();
const as = (actor: string, body: ActionBody): Action => ({ ...body, actor, at: now }) as Action;
const find = <T extends Card>(g: Group, id: string) => g.cards.find((c) => c.id === id) as T;

describe("the board's layout", () => {
  it("fits more columns on a wider screen, and always at least one", () => {
    expect(columnsFor(320)).toBe(1);
    expect(columnsFor(1280 - 48)).toBe(3);
    expect(columnsFor(2560 - 48)).toBe(MAX_COLUMNS);
    expect(columnsFor(100)).toBe(1);
  });

  it("never lays a card out wider than the screen or narrower than the minimum", () => {
    for (const width of [320, 375, 700, 900, 1232, 1440, 1920, 2512]) {
      const columns = columnsFor(width);
      const w = columnWidth(width, columns);
      expect(columns * w + (columns - 1) * GAP).toBeLessThanOrEqual(width);
      if (columns > 1) expect(w).toBeGreaterThanOrEqual(MIN_CARD);
    }
  });

  it("flows cards into the shortest column, in order, with no overlap", () => {
    const items = [
      { id: "a", height: 300 },
      { id: "b", height: 100 },
      { id: "c", height: 100 },
      { id: "d", height: 100 },
    ];
    const { boxes, height } = flow(items, 2, 640);
    const w = columnWidth(640, 2);
    expect(boxes.get("a")).toEqual({ x: 0, y: 0, w, h: 300 });
    expect(boxes.get("b")).toEqual({ x: w + GAP, y: 0, w, h: 100 });
    expect(boxes.get("c")).toEqual({ x: w + GAP, y: 100 + GAP, w, h: 100 });
    expect(boxes.get("d")).toEqual({ x: w + GAP, y: 200 + 2 * GAP, w, h: 100 });
    expect(height).toBe(300 + 2 * GAP);
  });

  it("puts the same cards in one column on a phone", () => {
    const { boxes } = flow([{ id: "a", height: 50 }, { id: "b", height: 60 }], 1, 343);
    expect(boxes.get("a")).toEqual({ x: 0, y: 0, w: 343, h: 50 });
    expect(boxes.get("b")).toEqual({ x: 0, y: 50 + GAP, w: 343, h: 60 });
  });

  it("finds the card under the pointer", () => {
    const { boxes } = flow([{ id: "a", height: 100 }, { id: "b", height: 100 }], 2, 640);
    expect(cardAt(boxes, 10, 10)).toBe("a");
    expect(cardAt(boxes, 500, 50)).toBe("b");
    expect(cardAt(boxes, 10, 10, "a")).toBeNull();
    expect(cardAt(boxes, 10, 500)).toBeNull();
  });

  it("moves a card before another, or to the end", () => {
    const list = ["a", "b", "c", "d"].map((id) => ({ id }));
    const ids = (l: { id: string }[]) => l.map((x) => x.id).join("");
    expect(ids(moveBefore(list, "d", "b"))).toBe("adbc");
    expect(ids(moveBefore(list, "a", null))).toBe("bcda");
    expect(ids(moveBefore(list, "a", "gone"))).toBe("bcda");
    expect(moveBefore(list, "b", "c")).toBe(list);
    expect(moveBefore(list, "nope", "a")).toBe(list);
  });
});

describe("rearranging and editing cards", () => {
  const g = demoGroup(now);

  it("shares one order for the whole group", () => {
    const last = g.cards[g.cards.length - 1].id;
    const moved = reduce(g, as("you", { type: "card.move", cardId: last, beforeId: g.cards[0].id }));
    expect(moved.cards[0].id).toBe(last);
    expect(moved.cards).toHaveLength(g.cards.length);
    expect(reduce(moved, as("you", { type: "card.move", cardId: last, beforeId: g.cards[0].id }))).toBe(moved);
  });

  it("keeps votes when a poll option is renamed, and drops them when it is removed", () => {
    const poll = find<PollCard>(g, "c-poll");
    const voted = reduce(g, as("you", { type: "poll.vote", cardId: "c-poll", optionId: poll.options[0].id }));
    const before = find<PollCard>(voted, "c-poll");
    const draft = toDraft(before);
    if (draft.kind !== "poll") throw new Error("expected a poll draft");

    const renamed = applyDraft(before, { ...draft, title: "Dinner where?", options: ["Thai Basil", ...draft.options.slice(1)] }, () => "new1")!;
    const afterRename = find<PollCard>(reduce(voted, as("sam", { type: "card.edit", cardId: "c-poll", card: renamed })), "c-poll");
    expect(afterRename.title).toBe("Dinner where?");
    expect(afterRename.options[0]).toEqual({ id: poll.options[0].id, label: "Thai Basil" });
    expect(afterRename.votes).toEqual(before.votes);

    const removed = applyDraft(before, { ...draft, options: [...draft.options.slice(1), "Sushi"] }, () => "new2")!;
    const afterRemove = find<PollCard>(reduce(voted, as("sam", { type: "card.edit", cardId: "c-poll", card: removed })), "c-poll");
    expect(afterRemove.options.map((o) => o.label)).toContain("Sushi");
    expect(afterRemove.votes.you).toBeUndefined();
    expect(Object.keys(afterRemove.votes).length).toBeLessThan(Object.keys(before.votes).length);
  });

  it("never lets an edit rewrite what people did", () => {
    const todos = find<TodosCard>(g, "c-todos");
    const forged = { ...todos, items: todos.items.map((i) => ({ ...i, done: true, by: "you" })) };
    const after = find<TodosCard>(reduce(g, as("you", { type: "card.edit", cardId: "c-todos", card: forged })), "c-todos");
    expect(after.items.map((i) => [i.done, i.by])).toEqual(todos.items.map((i) => [i.done, i.by]));
  });

  it("refuses to edit a closed poll or change a card's kind", () => {
    const closed = find<PollCard>(g, "c-movie");
    expect(reduce(g, as("you", { type: "card.edit", cardId: "c-movie", card: { ...closed, title: "Changed" } }))).toBe(g);
    const other = { ...find<Card>(g, "c-rsvp"), id: "c-poll" } as Card;
    expect(reduce(g, as("you", { type: "card.edit", cardId: "c-poll", card: other }))).toBe(g);
  });

  it("turns every demo card into a draft and back without losing it", () => {
    for (const card of g.cards) {
      const next = applyDraft(card, toDraft(card), () => "x");
      expect(next, `${card.kind} should round-trip`).not.toBeNull();
      expect(next!.id).toBe(card.id);
      expect(next!.title).toBe(card.title);
    }
  });
});

describe("rides and chip-ins", () => {
  const g = demoGroup(now);

  it("gives one seat per person and none past the limit", () => {
    let next = reduce(g, as("you", { type: "rides.join", cardId: "c-rides", rideId: "r2" }));
    next = reduce(next, as("mei", { type: "rides.join", cardId: "c-rides", rideId: "r2" }));
    expect(find<RidesCard>(next, "c-rides").rides[1].riders).toEqual(["you", "mei"]);
    // The car is full.
    expect(reduce(next, as("leo", { type: "rides.join", cardId: "c-rides", rideId: "r2" }))).toBe(next);
    // Taking a seat in another car gives up the first one.
    next = reduce(next, as("you", { type: "rides.join", cardId: "c-rides", rideId: "r1" }));
    const rides = find<RidesCard>(next, "c-rides").rides;
    expect(rides[0].riders).toEqual(["priya", "you"]);
    expect(rides[1].riders).toEqual(["mei"]);
  });

  it("lets a rider become a driver, and only the driver cancel", () => {
    const offered = reduce(g, as("priya", { type: "rides.offer", cardId: "c-rides", rideId: "r3", seats: 2, from: " Uptown " }));
    const rides = find<RidesCard>(offered, "c-rides").rides;
    expect(rides[0].riders).toEqual([]);
    expect(rides[2]).toEqual({ id: "r3", driver: "priya", seats: 2, from: "Uptown", riders: [] });
    expect(reduce(offered, as("you", { type: "rides.cancel", cardId: "c-rides", rideId: "r3" }))).toBe(offered);
    const cancelled = reduce(offered, as("priya", { type: "rides.cancel", cardId: "c-rides", rideId: "r3" }));
    expect(find<RidesCard>(cancelled, "c-rides").rides).toHaveLength(2);
    expect(reduce(g, as("you", { type: "rides.offer", cardId: "c-rides", rideId: "r9", seats: 40 }))).toBe(g);
  });

  it("tracks pledges and finishes when the goal is met", () => {
    expect(needsYou(find<ChipinCard>(g, "c-chipin"), "you", now)).toBe(true);
    const pledged = reduce(g, as("you", { type: "chipin.pledge", cardId: "c-chipin", cents: 40_00 }));
    const card = find<ChipinCard>(pledged, "c-chipin");
    expect(card.pledges.you).toBe(40_00);
    expect(needsYou(card, "you", now)).toBe(false);
    expect(isDone(card, now)).toBe(true);
    const back = reduce(pledged, as("you", { type: "chipin.pledge", cardId: "c-chipin", cents: 0 }));
    expect(find<ChipinCard>(back, "c-chipin").pledges.you).toBeUndefined();
    expect(reduce(g, as("you", { type: "chipin.pledge", cardId: "c-chipin", cents: -5 }))).toBe(g);
  });
});

describe("the planner knows the new cards", () => {
  const ctx = { now, members: ["Sam", "Priya"] };
  const kinds = (text: string) => planFromText(text, ctx).cards.map((c) => c.kind);

  it("makes a link card from a web address", () => {
    const [card] = planFromText("Cabin booking https://example.com/cabins?id=7", ctx).cards;
    expect(card).toMatchObject({ kind: "link", title: "Cabin booking", url: "https://example.com/cabins?id=7" });
    expect(cleanUrl("example.com/a b")).toBeNull();
    expect(cleanUrl("javascript:alert(1)")).toBeNull();
    expect(cleanUrl("example.com/x")).toBe("https://example.com/x");
  });

  it("makes place, rides and chip-in cards", () => {
    expect(planFromText("Meeting at Blue Door Cafe, 12 Main Street", ctx).cards[0]).toMatchObject({
      kind: "place",
      address: "Blue Door Cafe, 12 Main Street",
    });
    expect(kinds("Carpool to the lake on Saturday")).toEqual(["rides"]);
    expect(kinds("Who can drive on Sunday?")).toEqual(["rides"]);
    expect(planFromText("Chip in $120 for Mei's gift", ctx).cards[0]).toMatchObject({ kind: "chipin", goal: 120 });
  });

  it("still spins a wheel for who's driving, and still splits costs", () => {
    expect(kinds("Spin the wheel: who's driving?")).toEqual(["wheel"]);
    expect(kinds("Split the cabin: $240")).toEqual(["split"]);
  });

  it("turns the new drafts into real cards", () => {
    const g = demoGroup(now);
    let n = 0;
    const cards = materialize(
      {
        plan: null,
        cards: [
          { kind: "place", title: "Dinner spot", address: " Blue Door  Cafe ", note: null },
          { kind: "link", title: "Menu", url: "bluedoor.example.com/menu", note: "Order ahead" },
          { kind: "rides", title: "Rides" },
          { kind: "chipin", title: "Gift", goal: 45.5 },
          { kind: "link", title: "Bad", url: "not a link", note: null },
        ],
      },
      { group: g, actor: "you", now, newId: () => `n${n++}` },
    );
    expect(cards.map((c) => c.kind)).toEqual(["place", "link", "rides", "chipin"]);
    expect(cards[0]).toMatchObject({ address: "Blue Door Cafe" });
    expect(cards[1]).toMatchObject({ url: "https://bluedoor.example.com/menu", note: "Order ahead" });
    expect(cards[3]).toMatchObject({ goalCents: 4550, pledges: {} });
  });
});
