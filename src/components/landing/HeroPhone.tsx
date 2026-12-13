"use client";

import { Mic, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { KIND } from "@/lib/kinds";
import type { CardKind } from "@/lib/types";

interface Mini {
  kind: CardKind;
  title: string;
  rows?: string[];
  tilt: string;
}

const SCENES: { sentence: string; cards: Mini[] }[] = [
  {
    sentence: "Plan dinner Saturday at 7, Thai or pizza",
    cards: [
      { kind: "poll", title: "Where should we eat?", rows: ["Thai", "Pizza"], tilt: "-1deg" },
      { kind: "rsvp", title: "Who's in for Saturday dinner?", tilt: "0.8deg" },
      { kind: "bring", title: "What are we bringing?", rows: ["Drinks", "Dessert"], tilt: "-0.6deg" },
      { kind: "countdown", title: "Saturday dinner · 7:00 PM", tilt: "1deg" },
    ],
  },
  {
    sentence: "Find a weekend for the lake and split the cabin",
    cards: [
      { kind: "when", title: "Which weekend works for the lake?", rows: ["This weekend", "Next weekend"], tilt: "0.8deg" },
      { kind: "split", title: "Lake trip costs", rows: ["$55.00 each"], tilt: "-1deg" },
    ],
  },
  {
    sentence: "Who's driving? Spin for it",
    cards: [{ kind: "wheel", title: "Who's driving?", rows: ["Sam · Priya · Jordan · Mei · Leo"], tilt: "-0.8deg" }],
  },
];

const TYPE_MS = 45;
const LAND_MS = 420;
const HOLD_MS = 2600;

/** The phone in the hero: a sentence gets typed, and cards land. */
export function HeroPhone() {
  const [scene, setScene] = useState(0);
  const [typed, setTyped] = useState(0);
  const [landed, setLanded] = useState(0);

  const { sentence, cards } = SCENES[scene];
  const doneTyping = typed >= sentence.length;

  useEffect(() => {
    // People who prefer less motion get the finished picture, with no loop.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = setTimeout(() => {
        setTyped(sentence.length);
        setLanded(cards.length);
      }, 0);
      return () => clearTimeout(id);
    }

    let delay: number;
    let step: () => void;
    if (!doneTyping) {
      delay = typed === 0 ? 700 : TYPE_MS;
      step = () => setTyped((n) => n + 1);
    } else if (landed < cards.length) {
      delay = LAND_MS;
      step = () => setLanded((n) => n + 1);
    } else {
      delay = HOLD_MS;
      step = () => {
        setScene((n) => (n + 1) % SCENES.length);
        setTyped(0);
        setLanded(0);
      };
    }
    const id = setTimeout(step, delay);
    return () => clearTimeout(id);
  }, [typed, landed, doneTyping, sentence.length, cards.length]);

  return (
    <div
      className="animate-float relative mx-auto h-[570px] w-[290px] rounded-[2.4rem] border-[10px] border-ink bg-paper shadow-hard-lg"
      style={{ "--r": "1.5deg" } as React.CSSProperties}
      aria-hidden="true"
    >
      <div className="flex h-full flex-col overflow-hidden rounded-[1.7rem]">
        <div className="flex items-center gap-2 border-b-[1.5px] border-ink px-3 py-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-ink bg-white text-base">
            🍜
          </span>
          <span>
            <span className="block font-display text-sm font-bold leading-tight">Friday Dinner Crew</span>
            <span className="block text-[10px] text-muted">6 members</span>
          </span>
        </div>

        <div className="flex min-h-0 flex-1 flex-col justify-end gap-2 overflow-hidden px-3 py-3">
          {cards.slice(0, landed).map((card) => {
            const info = KIND[card.kind];
            return (
              <div
                key={`${scene}-${card.kind}`}
                className="animate-land rounded-xl border-[1.5px] border-ink bg-white p-2 shadow-hard-sm"
                style={{ "--tilt": card.tilt } as React.CSSProperties}
              >
                <span className="stamp !text-[8px]">
                  <info.icon className="h-2.5 w-2.5" strokeWidth={2.5} />
                  {info.stamp}
                </span>
                <p className="mt-1 font-display text-[13px] font-bold leading-tight">{card.title}</p>
                {card.rows && (
                  <div className="mt-1.5 space-y-1">
                    {card.rows.map((row) => (
                      <div key={row} className="rounded-md border border-ink/40 px-2 py-0.5 text-[10px] font-semibold">
                        {row}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="px-3 pb-3">
          <div className="flex min-h-10 items-center gap-1.5 rounded-xl border-[1.5px] border-ink bg-white px-2 py-1.5 shadow-hard-sm">
            <Sparkles className="h-4 w-4 shrink-0 text-cobalt" />
            <span className="min-w-0 flex-1 text-[11px] leading-tight">
              {sentence.slice(0, typed)}
              {!doneTyping && <span className="animate-caret ml-px inline-block h-3 w-px translate-y-0.5 bg-ink" />}
            </span>
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-cobalt/40 text-white">
              <Mic className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
