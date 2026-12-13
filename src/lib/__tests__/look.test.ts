import { describe, expect, it } from "vitest";
import { KINDS } from "../kinds";
import { admit } from "../live/room";
import {
  BOARD_COLORS,
  boardSurface,
  CARD_COLORS,
  cardColor,
  cleanLook,
  cleanStickers,
  contrast,
  KIND_COLOR,
  PRESETS,
  STICKER_SETS,
} from "../look";
import { reduce, type Action, type ActionBody } from "../reducer";
import { demoGroup } from "../seed";
import type { Card, Group } from "../types";

const now = new Date(2026, 11, 14, 16, 0).getTime();
const g = demoGroup(now);
const as = (actor: string, body: ActionBody): Action => ({ ...body, actor, at: now }) as Action;
const find = (group: Group, id: string) => group.cards.find((c) => c.id === id) as Card;

const INK = "#1d1b18";
const MUTED = "#6b655c";

describe("the palette", () => {
  it("keeps ink and grey text readable on every card colour", () => {
    for (const swatch of CARD_COLORS) {
      expect(contrast(INK, swatch.hex), swatch.name).toBeGreaterThan(12);
      expect(contrast(MUTED, swatch.hex), swatch.name).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps headings readable on every board background", () => {
    for (const swatch of BOARD_COLORS) {
      expect(contrast(INK, swatch.hex), swatch.name).toBeGreaterThan(12);
      expect(contrast(MUTED, swatch.hex), swatch.name).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("has a colour for every kind of card, and presets that exist", () => {
    const ids = new Set(CARD_COLORS.map((c) => c.id));
    const stickers = new Set(STICKER_SETS.flatMap((s) => s.stickers));
    for (const kind of KINDS) expect(ids.has(KIND_COLOR[kind.kind]), kind.kind).toBe(true);
    for (const preset of PRESETS) {
      expect(ids.has(preset.color), preset.name).toBe(true);
      expect(stickers.has(preset.sticker), preset.name).toBe(true);
    }
    expect(stickers.size).toBe(STICKER_SETS.reduce((n, s) => n + s.stickers.length, 0));
  });
});

describe("a card's colour", () => {
  const poll = find(g, "c-poll");

  it("comes from its kind until someone chooses one", () => {
    expect(cardColor(poll).id).toBe("butter");
    expect(cardColor({ ...poll, color: "mint" }).id).toBe("mint");
    expect(cardColor({ ...poll, color: "not-a-colour" }).id).toBe("butter");
  });

  it("can follow the plan instead, so one plan's cards match", () => {
    const look = { cards: "plan" as const };
    const of = (id: string) => cardColor(find(g, id), look, g.cards).id;
    expect(of("c-poll")).toBe(of("c-rsvp"));
    expect(of("c-itinerary")).toBe(of("c-rides"));
    expect(of("c-poll")).not.toBe(of("c-itinerary"));
    expect(of("c-question")).toBe("white");
    // A colour someone picked still wins.
    expect(cardColor({ ...poll, color: "rose" }, look, g.cards).id).toBe("rose");
  });

  it("is white everywhere when the board is set to plain", () => {
    expect(cardColor(poll, { cards: "plain" }).id).toBe("white");
    expect(cardColor({ ...poll, color: "sky" }, { cards: "plain" }).id).toBe("sky");
  });
});

describe("dressing a card", () => {
  it("sets a colour and stickers, and nothing it wasn't asked to", () => {
    const coloured = reduce(g, as("sam", { type: "card.style", cardId: "c-poll", color: "sky" }));
    expect(find(coloured, "c-poll")).toMatchObject({ color: "sky", stickers: ["🍜"] });
    const stuck = reduce(coloured, as("sam", { type: "card.style", cardId: "c-poll", stickers: ["✈️", "🍜"] }));
    expect(find(stuck, "c-poll")).toMatchObject({ color: "sky", stickers: ["✈️", "🍜"] });
    // Votes and everything else are untouched.
    expect((find(stuck, "c-poll") as Extract<Card, { kind: "poll" }>).votes).toEqual(
      (find(g, "c-poll") as Extract<Card, { kind: "poll" }>).votes,
    );
  });

  it("goes back to the default colour and peels every sticker off", () => {
    const dressed = reduce(g, as("sam", { type: "card.style", cardId: "c-poll", color: "sky" }));
    const bare = reduce(dressed, as("sam", { type: "card.style", cardId: "c-poll", color: null, stickers: [] }));
    expect(find(bare, "c-poll").color).toBeUndefined();
    expect(find(bare, "c-poll").stickers).toBeUndefined();
  });

  it("keeps only real stickers, once each, three at most", () => {
    expect(cleanStickers(["🎉", "🎉", "<script>", 7, "🍕", "⭐", "🔥"])).toEqual(["🎉", "🍕", "⭐"]);
    const next = reduce(g, as("sam", { type: "card.style", cardId: "c-poll", color: "javascript:", stickers: ["nope"] }));
    expect(find(next, "c-poll").color).toBeUndefined();
    expect(find(next, "c-poll").stickers).toBeUndefined();
  });

  it("changes nothing when nothing changes, and works on a closed poll too", () => {
    expect(reduce(g, as("sam", { type: "card.style", cardId: "c-poll", stickers: ["🍜"] }))).toBe(g);
    expect(reduce(g, as("sam", { type: "card.style", cardId: "missing", color: "sky" }))).toBe(g);
    const closed = reduce(g, as("sam", { type: "card.style", cardId: "c-movie", color: "lilac" }));
    expect(find(closed, "c-movie").color).toBe("lilac");
  });

  it("survives an edit to the card's wording", () => {
    const dressed = reduce(g, as("sam", { type: "card.style", cardId: "c-question", color: "mint", stickers: ["⭐"] }));
    const question = find(dressed, "c-question");
    const edited = reduce(dressed, as("sam", { type: "card.edit", cardId: "c-question", card: { ...question, title: "Best meal this month?" } }));
    expect(find(edited, "c-question")).toMatchObject({ title: "Best meal this month?", color: "mint", stickers: ["⭐"] });
  });
});

describe("the board's look", () => {
  it("falls back to paper and dots for anything unknown", () => {
    expect(cleanLook(undefined)).toEqual({ bg: "paper", pattern: "dots", cards: "kind" });
    expect(cleanLook({ bg: "url(evil)", pattern: "zigzag", cards: 3 })).toEqual({ bg: "paper", pattern: "dots", cards: "kind" });
    expect(boardSurface({ bg: "sky", pattern: "plain" })).toEqual({ backgroundColor: "#e6eeff" });
    expect(boardSurface({ bg: "nope" }).backgroundColor).toBe("#fbf6ec");
    expect(boardSurface({ pattern: "grid" }).backgroundImage).toContain("linear-gradient");
  });

  it("is saved with the group, and only when it really changes", () => {
    const next = reduce(g, as("you", { type: "group.set", look: { bg: "mint", pattern: "lines" } }));
    expect(next.look).toEqual({ bg: "mint", pattern: "lines", cards: "kind" });
    expect(next.name).toBe(g.name);
    expect(reduce(next, as("you", { type: "group.set", look: { bg: "mint", pattern: "lines", cards: "kind" } }))).toBe(next);
    // Asking for the default on a board that never changed is not a change.
    expect(reduce(g, as("you", { type: "group.set", look: { bg: "paper" } }))).toBe(g);
  });

  it("is checked by the server", () => {
    expect(admit(g, "you", { type: "group.set", look: { bg: "sky", pattern: "grid", cards: "plan" } }, now).ok).toBe(true);
    expect(admit(g, "you", { type: "group.set", look: { pattern: "zigzag" } }, now)).toEqual({ ok: false, why: "bad" });
    expect(admit(g, "you", { type: "card.style", cardId: "c-poll", color: "sky", stickers: ["🎉"] }, now).ok).toBe(true);
    expect(admit(g, "you", { type: "card.style", cardId: "c-poll", color: null }, now).ok).toBe(true);
    expect(admit(g, "you", { type: "card.style", cardId: "c-poll", color: "#ff0000" }, now)).toEqual({ ok: false, why: "bad" });
    expect(admit(g, "you", { type: "card.style", cardId: "c-poll", stickers: ["🎉", "🍕", "⭐", "🔥"] }, now)).toEqual({ ok: false, why: "bad" });
    expect(admit(g, "you", { type: "card.style", cardId: "c-poll", stickers: ["<b>"] }, now)).toEqual({ ok: false, why: "bad" });
    expect(admit(g, "stranger", { type: "card.style", cardId: "c-poll", color: "sky" }, now)).toEqual({ ok: false, why: "outsider" });
  });

  it("lets a posted card arrive already dressed", () => {
    const card = { id: "n1", kind: "note", title: "Packing", createdBy: "x", createdAt: 1, body: "Bring boots", seenBy: [], color: "peach", stickers: ["🧳"] };
    const verdict = admit(g, "you", { type: "cards.post", cards: [card] }, now);
    expect(verdict.ok).toBe(true);
    if (verdict.ok && verdict.action.type === "cards.post") {
      expect(verdict.action.cards[0]).toMatchObject({ color: "peach", stickers: ["🧳"], createdBy: "you" });
    }
    expect(admit(g, "you", { type: "cards.post", cards: [{ ...card, color: "red" }] }, now).ok).toBe(false);
  });
});
