import { describe, expect, it } from "vitest";
import { admit } from "../live/room";
import { newGroup } from "../live/wire";
import { guessCurrency, money, plainAmounts, UPI_ID, upiLink } from "../money";
import { planMessage, planNames, planSummaries } from "../plan";
import { planFromText } from "../planner/rules";
import { reduce, type Action, type ActionBody } from "../reducer";
import { demoGroup } from "../seed";
import { cardMessage, chatNames, groupNudge, inviteMessage, telegramUrl, whatsappUrl, withLink } from "../share";
import type { Card, Group, PollCard } from "../types";

const now = new Date(2026, 11, 14, 16, 0).getTime();
const g = demoGroup(now);
const as = (actor: string, body: ActionBody): Action => ({ ...body, actor, at: now }) as Action;
const find = <T extends Card>(group: Group, id: string) => group.cards.find((c) => c.id === id) as T;

describe("messages for the chat", () => {
  it("reads as a nudge once some people have answered", () => {
    const poll = find<PollCard>(g, "c-poll");
    const message = cardMessage(poll, g, "you", now);
    expect(message.text).toBe('3 of 6 voted on "Where should we eat?". Waiting on Mei, Leo and me.');
    expect(message.ask).toBe("Vote here:");
  });

  it("reads as a plain invitation when nobody has answered", () => {
    const fresh: PollCard = { ...find<PollCard>(g, "c-poll"), votes: {} };
    expect(cardMessage(fresh, g, "you", now)).toEqual({ text: "Where should we eat?", ask: "Vote here:" });
  });

  it("says what is still needed on a bring list and what a closed poll decided", () => {
    expect(cardMessage(find(g, "c-bring"), g, "you", now).text).toMatch(/Still needed: /);
    expect(cardMessage(find(g, "c-movie"), g, "you", now)).toEqual({
      text: '"Movie night pick?" is decided: Knives Out.',
      ask: "See it here:",
    });
  });

  it("has something to say about every kind of card", () => {
    for (const card of g.cards) {
      const message = cardMessage(card, g, "you", now);
      expect(message.text.length, card.kind).toBeGreaterThan(2);
      expect(message.ask.endsWith(":"), card.kind).toBe(true);
    }
  });

  it("writes the sender as me, last", () => {
    expect(chatNames(g.members.slice(0, 3), "you")).toBe("Sam, Priya and me");
    expect(chatNames(g.members.slice(1, 3), "you")).toBe("Sam and Priya");
  });

  it("sums up everything still open in one message", () => {
    const nudge = groupNudge(g, "you", now);
    expect(nudge.text.startsWith("Still open in Friday Dinner Crew:")).toBe(true);
    expect(nudge.text).toContain("• Where should we eat?: waiting on Mei, Leo and me");
    // Everyone a nudge is for gets named.
    expect(nudge.text).toContain("• Cabin rules: waiting on Jordan, Mei, Leo and me");
    expect(nudge.text).not.toContain("Movie night pick?");
    const quiet: Group = { ...g, cards: [find(g, "c-movie")] };
    expect(groupNudge(quiet, "you", now).text).toMatch(/^All caught up/);
  });

  it("builds WhatsApp and Telegram links that carry the message and the link", () => {
    const message = inviteMessage(g);
    const url = "https://example.com/g#abc";
    expect(withLink(message, url).endsWith(`No account needed: ${url}`)).toBe(true);
    const wa = new URL(whatsappUrl(message, url));
    expect(wa.origin + wa.pathname).toBe("https://wa.me/");
    expect(wa.searchParams.get("text")).toBe(withLink(message, url));
    const tg = new URL(telegramUrl(message, url));
    expect(tg.origin + tg.pathname).toBe("https://t.me/share/url");
    expect(tg.searchParams.get("url")).toBe(url);
    expect(tg.searchParams.get("text")).toContain("Join Friday Dinner Crew");
  });
});

describe("the plan view", () => {
  const plans = planSummaries(g, now);

  it("groups cards by plan, soonest first, with loose cards last", () => {
    expect(plans.map((p) => p.name)).toEqual(["Saturday dinner", "Lake trip", ""]);
    expect(plans[0].at).toBeDefined();
    expect(planNames(g)).toEqual(expect.arrayContaining(["Saturday dinner", "Lake trip"]));
  });

  it("pulls out when, where, who's in and who's bringing what", () => {
    const dinner = plans[0];
    const labels = dinner.facts.map((f) => f.label);
    expect(labels[0]).toBe("When");
    expect(labels).toEqual(expect.arrayContaining(["In", "Bringing"]));
    expect(dinner.facts.find((f) => f.label === "In")).toMatchObject({ value: "Sam, Priya, Jordan and Mei", detail: "4 of 6" });

    const lake = plans[1];
    expect(lake.facts.find((f) => f.label === "Where")!.value).toBe("Pine Ridge Cabins, 42 Lakeshore Road");
    expect(lake.facts.find((f) => f.label === "Rides")!.value).toContain("Sam drives with Priya (2 left)");
    expect(lake.facts.find((f) => f.label === "Link")!.href).toBe("https://example.com/playlists/lake-trip");
  });

  it("lists what is still open, and nothing that is finished", () => {
    const dinner = plans[0];
    expect(dinner.open.some((o) => o.text.startsWith("Where should we eat?"))).toBe(true);
    expect(dinner.open.some((o) => o.text.startsWith("Still needed:"))).toBe(true);
    expect(plans.flatMap((p) => p.open).some((o) => o.text.includes("Movie night"))).toBe(false);
    expect(plans[2].facts.find((f) => f.label === "Decided")).toMatchObject({ value: "Knives Out" });
  });

  it("writes a plan as a message", () => {
    const text = planMessage(plans[0], g);
    const lines = text.split("\n");
    expect(lines[0]).toBe("Saturday dinner");
    expect(lines[1].startsWith("When: ")).toBe(true);
    expect(text).toContain("Still open:\n• ");
    expect(text).toContain("In (4 of 6): Sam, Priya, Jordan and Mei");
  });

  it("writes the reader as you on screen and me in a message, last in a list", () => {
    const open = (word: "you" | "me") => planSummaries(g, now, { id: "you", word })[0].open.map((o) => o.text);
    expect(open("you")).toContain("Who's in for Saturday dinner? Waiting on you.");
    expect(open("me")).toContain("Who's in for Saturday dinner? Waiting on me.");

    const driving = reduce(g, as("you", { type: "rides.offer", cardId: "c-rides", rideId: "r-mine", seats: 3, from: "Home" }));
    const rides = (word: "you" | "me") =>
      planSummaries(driving, now, { id: "you", word })
        .find((p) => p.name === "Lake trip")!
        .facts.find((f) => f.label === "Rides")!.value;
    expect(rides("you")).toContain("You drive (3 left)");
    expect(rides("me")).toContain("I drive (3 left)");

    const joined = reduce(g, as("you", { type: "rsvp.set", cardId: "c-rsvp", value: "in" }));
    const dinner = planSummaries(joined, now, { id: "you", word: "me" })[0];
    expect(dinner.facts.find((f) => f.label === "In")!.value).toBe("Sam, Priya, Jordan, Mei and me");
  });

  it("lets an edit move a card into a plan, and out again", () => {
    const question = find(g, "c-question");
    const moved = reduce(g, as("you", { type: "card.edit", cardId: "c-question", card: { ...question, plan: " Lake  trip " } }));
    expect(find(moved, "c-question").plan).toBe("Lake trip");
    const back = reduce(moved, as("you", { type: "card.edit", cardId: "c-question", card: { ...question, plan: undefined } }));
    expect(find(back, "c-question").plan).toBeUndefined();
    // A closed poll is a record: it can't be moved either.
    const closed = find(g, "c-movie");
    expect(reduce(g, as("you", { type: "card.edit", cardId: "c-movie", card: { ...closed, plan: "Lake trip" } }))).toBe(g);
  });
});

describe("money and UPI", () => {
  it("writes amounts in the group's currency", () => {
    expect(money(45000, "INR")).toBe("₹450");
    expect(money(12050000, "INR")).toBe("₹1,20,500");
    expect(money(1250, "USD")).toBe("$12.50");
    expect(money(9000)).toBe("$90");
    expect(money(500, "nonsense")).toBe("$5");
  });

  it("guesses a currency from the browser's language", () => {
    expect(guessCurrency("en-IN")).toBe("INR");
    expect(guessCurrency("en-GB")).toBe("GBP");
    expect(guessCurrency("de-DE")).toBe("EUR");
    expect(guessCurrency("en")).toBe("USD");
    expect(guessCurrency(undefined)).toBe("USD");
  });

  it("reads amounts however they are written", () => {
    expect(plainAmounts("Chip in ₹500 for gas")).toBe("Chip in $500 for gas");
    expect(plainAmounts("split the cabin: Rs 2400")).toBe("split the cabin: $2400");
    expect(plainAmounts("collect 300 rupees for cake")).toBe("collect $300 for cake");
    const ctx = { now, members: ["Sam"] };
    expect(planFromText("Chip in ₹500 for gas", ctx).cards[0]).toMatchObject({ kind: "chipin", goal: 500 });
    expect(planFromText("Split the cabin: Rs 2400", ctx).cards[0]).toMatchObject({ kind: "split" });
  });

  it("changes a group's name, icon and currency, and nothing it wasn't asked to", () => {
    const next = reduce(g, as("you", { type: "group.set", currency: "INR" }));
    expect(next.currency).toBe("INR");
    expect(next.name).toBe(g.name);
    expect(reduce(next, as("you", { type: "group.set", currency: "INR" }))).toBe(next);
    expect(reduce(g, as("you", { type: "group.set", currency: "XYZ", name: "  " }))).toBe(g);
    expect(reduce(g, as("you", { type: "group.set", name: " Dinner   Club " })).name).toBe("Dinner Club");
  });

  it("keeps a UPI ID only if it looks like one, and only for yourself", () => {
    const set = reduce(g, as("sam", { type: "member.upi", upi: " sam.rivera@okbank " }));
    expect(set.members.find((m) => m.id === "sam")!.upi).toBe("sam.rivera@okbank");
    expect(set.members.filter((m) => m.upi).length).toBe(1);
    expect(reduce(g, as("sam", { type: "member.upi", upi: "not a upi id" }))).toBe(g);
    expect(reduce(g, as("stranger", { type: "member.upi", upi: "x@bank" }))).toBe(g);
    const cleared = reduce(set, as("sam", { type: "member.upi", upi: "" }));
    expect(cleared.members.find((m) => m.id === "sam")!.upi).toBeUndefined();
    expect(UPI_ID.test("javascript:alert(1)")).toBe(false);
  });

  it("builds a UPI payment request with the amount, payee and note", () => {
    const link = new URL(upiLink({ upi: "sam@okbank", name: "Sam Rivera" }, 45050, "Lake trip costs"));
    expect(link.protocol).toBe("upi:");
    expect(link.searchParams.get("pa")).toBe("sam@okbank");
    expect(link.searchParams.get("pn")).toBe("Sam Rivera");
    expect(link.searchParams.get("am")).toBe("450.50");
    expect(link.searchParams.get("cu")).toBe("INR");
    expect(link.searchParams.get("tn")).toBe("Lake trip costs");
  });

  it("lets the server accept the new settings and refuse bad ones", () => {
    expect(admit(g, "you", { type: "group.set", currency: "INR" }, now).ok).toBe(true);
    expect(admit(g, "you", { type: "group.set", currency: "DOGE" }, now)).toEqual({ ok: false, why: "bad" });
    expect(admit(g, "you", { type: "member.upi", upi: "you@okbank" }, now).ok).toBe(true);
    expect(admit(g, "you", { type: "member.upi", upi: "" }, now).ok).toBe(true);
    expect(admit(g, "you", { type: "member.upi", upi: "not a upi id" }, now)).toEqual({ ok: false, why: "bad" });
    expect(newGroup.safeParse({ name: "Trip", emoji: "x", currency: "INR" }).success).toBe(true);
    expect(newGroup.safeParse({ name: "Trip", emoji: "x", currency: "nope" }).success).toBe(false);
    expect(newGroup.safeParse({ name: "Trip", emoji: "x" }).success).toBe(true);
  });
});
