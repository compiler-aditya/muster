"use client";

import { Check } from "lucide-react";
import { CardView } from "@/components/cards/CardView";
import { Sheet } from "@/components/ui/Sheet";
import {
  BOARD_COLORS,
  boardSurface,
  CARD_COLORS,
  cardColor,
  cleanLook,
  COLOR_MODES,
  MAX_STICKERS,
  PATTERNS,
  PRESETS,
  STICKER_SETS,
  type BoardLook,
  type Swatch,
} from "@/lib/look";
import { useGroup } from "@/lib/store";
import type { Card } from "@/lib/types";

const HEADING = "mb-2 text-[11px] font-bold uppercase tracking-wider text-muted";

/** A round colour you can pick. The tick shows which one is on. */
function SwatchButton({
  swatch,
  label,
  on,
  onPick,
}: {
  swatch: Swatch;
  label: string;
  on: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      aria-label={label}
      title={label}
      onClick={onPick}
      className={`grid h-11 w-11 place-items-center rounded-full border-[1.5px] border-ink transition-transform duration-100 active:scale-95 ${
        on ? "shadow-hard-sm ring-2 ring-cobalt ring-offset-2 ring-offset-paper" : ""
      }`}
      style={{ backgroundColor: swatch.hex }}
    >
      {on && <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />}
    </button>
  );
}

/** Colour and stickers for one card. Every tap is saved straight away, for the whole group. */
export function CardLookSheet({ card, onClose }: { card: Card; onClose: () => void }) {
  const { group, dispatch } = useGroup();
  const stickers = card.stickers ?? [];
  const auto = cardColor({ ...card, color: undefined }, group.look, group.cards);
  const full = stickers.length >= MAX_STICKERS;

  const toggle = (sticker: string) => {
    const next = stickers.includes(sticker) ? stickers.filter((s) => s !== sticker) : [...stickers, sticker];
    dispatch({ type: "card.style", cardId: card.id, stickers: next });
  };

  return (
    <Sheet
      title="Colour and stickers"
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-ghost btn-lg"
            disabled={card.color === undefined && stickers.length === 0}
            onClick={() => dispatch({ type: "card.style", cardId: card.id, color: null, stickers: [] })}
          >
            Reset
          </button>
          <button type="button" className="btn btn-primary btn-lg flex-1" onClick={onClose}>
            Done
          </button>
        </div>
      }
    >
      <div className="pl-2 pt-5">
        <CardView card={card} bare />
      </div>

      <section className="mt-6">
        <h3 className={HEADING}>Quick looks</h3>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => {
            const swatch = CARD_COLORS.find((c) => c.id === preset.color)!;
            return (
              <button
                key={preset.id}
                type="button"
                className="btn"
                style={{ backgroundColor: swatch.hex }}
                onClick={() =>
                  dispatch({
                    type: "card.style",
                    cardId: card.id,
                    color: preset.color,
                    stickers: [preset.sticker, ...stickers.filter((s) => s !== preset.sticker)].slice(0, MAX_STICKERS),
                  })
                }
              >
                <span aria-hidden="true">{preset.sticker}</span>
                {preset.name}
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-6">
        <h3 className={HEADING} id="look-colour">
          Colour
        </h3>
        <div role="radiogroup" aria-labelledby="look-colour" className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            role="radio"
            aria-checked={card.color === undefined}
            onClick={() => dispatch({ type: "card.style", cardId: card.id, color: null })}
            className={`inline-flex h-11 items-center gap-1.5 rounded-full border-[1.5px] border-ink px-3.5 text-sm font-semibold ${
              card.color === undefined ? "shadow-hard-sm ring-2 ring-cobalt ring-offset-2 ring-offset-paper" : ""
            }`}
            style={{ backgroundColor: auto.hex }}
          >
            {card.color === undefined && <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />}
            Auto
          </button>
          {CARD_COLORS.map((swatch) => (
            <SwatchButton
              key={swatch.id}
              swatch={swatch}
              label={swatch.name}
              on={card.color === swatch.id}
              onPick={() => dispatch({ type: "card.style", cardId: card.id, color: swatch.id })}
            />
          ))}
        </div>
      </section>

      <section className="mt-6">
        <h3 className={HEADING}>
          Stickers · {stickers.length} of {MAX_STICKERS}
        </h3>
        <div className="space-y-3">
          {STICKER_SETS.map((set) => (
            <div key={set.name} role="group" aria-label={`${set.name} stickers`} className="grid grid-cols-8 gap-1">
              {set.stickers.map((sticker) => {
                const on = stickers.includes(sticker);
                return (
                  <button
                    key={sticker}
                    type="button"
                    aria-pressed={on}
                    aria-label={`${set.name} sticker ${sticker}`}
                    disabled={full && !on}
                    onClick={() => toggle(sticker)}
                    className={`grid aspect-square min-h-10 place-items-center rounded-xl text-2xl transition-transform duration-100 active:scale-90 disabled:opacity-35 ${
                      on ? "border-[1.5px] border-ink bg-highlight shadow-hard-sm" : "hover:bg-ink/[0.07]"
                    }`}
                  >
                    <span aria-hidden="true">{sticker}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">Tap a sticker again to peel it off. Everyone in the group sees the card the same way.</p>
      </section>
    </Sheet>
  );
}

/** The whole board's look: what the cards sit on, and how they get their colours. */
export function BoardLookSheet({ onClose }: { onClose: () => void }) {
  const { group, dispatch } = useGroup();
  const look = cleanLook(group.look);
  const set = (change: BoardLook) => dispatch({ type: "group.set", look: { ...look, ...change } });
  const isDefault = look.bg === "paper" && look.pattern === "dots" && look.cards === "kind";

  return (
    <Sheet
      title="Board look"
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost btn-lg" disabled={isDefault} onClick={() => set({ bg: "paper", pattern: "dots", cards: "kind" })}>
            Reset
          </button>
          <button type="button" className="btn btn-primary btn-lg flex-1" onClick={onClose}>
            Done
          </button>
        </div>
      }
    >
      <p className="text-sm text-muted">Make the board yours. Everyone in {group.name} sees the same look.</p>

      <section className="mt-5">
        <h3 className={HEADING} id="board-bg">
          Background
        </h3>
        <div role="radiogroup" aria-labelledby="board-bg" className="flex flex-wrap gap-2.5">
          {BOARD_COLORS.map((swatch) => (
            <SwatchButton key={swatch.id} swatch={swatch} label={swatch.name} on={look.bg === swatch.id} onPick={() => set({ bg: swatch.id })} />
          ))}
        </div>
      </section>

      <section className="mt-6">
        <h3 className={HEADING} id="board-pattern">
          Pattern
        </h3>
        <div role="radiogroup" aria-labelledby="board-pattern" className="grid grid-cols-4 gap-2">
          {PATTERNS.map((pattern) => {
            const on = look.pattern === pattern.id;
            return (
              <button
                key={pattern.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set({ pattern: pattern.id })}
                className={`overflow-hidden rounded-xl border-[1.5px] border-ink text-sm font-semibold ${on ? "shadow-hard-sm ring-2 ring-cobalt ring-offset-2 ring-offset-paper" : ""}`}
              >
                <span className="block h-12" style={boardSurface({ bg: look.bg, pattern: pattern.id })} aria-hidden="true" />
                <span className="block border-t-[1.5px] border-ink bg-white py-1.5">{pattern.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="mt-6">
        <h3 className={HEADING} id="board-cards">
          Card colours
        </h3>
        <div role="radiogroup" aria-labelledby="board-cards" className="space-y-2">
          {COLOR_MODES.map((mode) => {
            const on = look.cards === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => set({ cards: mode.id })}
                className={`flex w-full items-center gap-3 rounded-xl border-[1.5px] border-ink bg-white px-3 py-2.5 text-left ${on ? "shadow-hard-sm" : ""}`}
              >
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-[1.5px] border-ink ${on ? "bg-cobalt text-white" : "bg-white"}`}>
                  {on && <Check className="h-3 w-3" strokeWidth={3.5} aria-hidden="true" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold">{mode.name}</span>
                  <span className="block text-xs text-muted">{mode.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted">A card you coloured yourself keeps its colour. Open a card&apos;s menu to change it or add stickers.</p>
      </section>
    </Sheet>
  );
}
