"use client";

import { Pin } from "lucide-react";
import type { ReactNode } from "react";
import { KIND } from "@/lib/kinds";
import { isDone, MAX_PINNED, needsYou } from "@/lib/selectors";
import { useGroup } from "@/lib/store";
import type { Card } from "@/lib/types";

/** The frame every card shares: kind stamp, plan name, pin, title. */
export function CardShell({
  card,
  children,
  onOpen,
  bare = false,
}: {
  card: Card;
  children: ReactNode;
  /** Opens the card's detail sheet. */
  onOpen?: () => void;
  /** Hide the pin and the "needs you" flag (landing page previews, detail sheet). */
  bare?: boolean;
}) {
  const { group, me, now, dispatch, toast } = useGroup();
  const info = KIND[card.kind];
  const Icon = info.icon;
  const done = isDone(card, now);
  const needs = !bare && needsYou(card, me, now);
  const pinFull = !card.pinned && group.cards.filter((c) => c.pinned).length >= MAX_PINNED;

  return (
    <article
      id={bare ? undefined : `card-${card.id}`}
      className={`paper-card animate-land relative scroll-mt-28 p-4 ${done ? "bg-cream" : ""}`}
    >
      {needs && (
        <span className="stamp absolute -top-2.5 right-3 bg-highlight shadow-[1px_1px_0_#1d1b18]">
          Needs you
        </span>
      )}
      <header className="flex min-h-6 items-center gap-2">
        <span className="stamp">
          <Icon className="h-3 w-3" strokeWidth={2.5} />
          {info.stamp}
        </span>
        {card.plan && <span className="truncate text-xs text-muted">Plan · {card.plan}</span>}
        <span className="ml-auto flex shrink-0 items-center gap-1">
          {done && <span className="stamp border-done text-done">Done</span>}
          {!bare && (
            <button
              type="button"
              aria-label={card.pinned ? `Unpin ${card.title}` : `Pin ${card.title} to the top`}
              aria-pressed={Boolean(card.pinned)}
              onClick={() => {
                if (pinFull) return toast(`Only ${MAX_PINNED} cards can be pinned. Unpin one first.`);
                dispatch({ type: "card.pin", cardId: card.id, pinned: !card.pinned });
              }}
              className={`-mr-1.5 rounded-lg p-1.5 hover:bg-ink/[0.06] ${card.pinned ? "text-cobalt" : "text-muted"}`}
            >
              <Pin className="h-4 w-4" fill={card.pinned ? "currentColor" : "none"} />
            </button>
          )}
        </span>
      </header>
      <h3 className="mt-2.5 font-display text-xl font-bold leading-tight">
        {onOpen ? (
          <button
            type="button"
            onClick={onOpen}
            className="text-left decoration-2 underline-offset-4 hover:underline"
          >
            {card.title}
          </button>
        ) : (
          card.title
        )}
      </h3>
      <div className="mt-3">{children}</div>
    </article>
  );
}

/** A small text input with an "Add" button, used by lists. */
export function AddLine({
  placeholder,
  onAdd,
  label = "Add",
}: {
  placeholder: string;
  onAdd: (text: string) => void;
  label?: string;
}) {
  return (
    <form
      className="mt-2 flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const input = e.currentTarget.elements.namedItem("text") as HTMLInputElement;
        const text = input.value.trim();
        if (!text) return;
        onAdd(text);
        input.value = "";
      }}
    >
      <input name="text" className="field !py-1.5" placeholder={placeholder} maxLength={80} autoComplete="off" />
      <button type="submit" className="btn btn-ghost shrink-0">
        {label}
      </button>
    </form>
  );
}
