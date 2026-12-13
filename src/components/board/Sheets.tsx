"use client";

import { ArrowDown, ArrowUp, Palette, Pencil, Pin, Search, Share2, Trash2 } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { CardView } from "@/components/cards/CardView";
import { Avatar } from "@/components/ui/Avatar";
import { Sheet } from "@/components/ui/Sheet";
import { BRAND } from "@/lib/brand";
import { KIND, KINDS } from "@/lib/kinds";
import type { DraftKind } from "@/lib/planner/schema";
import { answeredBy, canEdit, isAnswerable, isDone, MAX_PINNED, memberById } from "@/lib/selectors";
import { useGroup } from "@/lib/store";
import { ago, fmtDateTime } from "@/lib/time";
import type { Card } from "@/lib/types";

const GROUPS = ["Decide", "Plan", "Keep in touch"] as const;

/**
 * Pick a kind of card. Type to filter, arrow keys to move, Enter to choose.
 * A small menu on a computer, a sheet from the bottom on a phone.
 */
export function AddMenu({ onClose, onPick }: { onClose: () => void; onPick: (kind: DraftKind) => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const q = query.trim().toLowerCase();
  const shown = q
    ? KINDS.filter((k) => `${k.name} ${k.stamp} ${k.hint} ${k.kind}`.toLowerCase().includes(q))
    : KINDS;
  const current = Math.min(active, Math.max(0, shown.length - 1));

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((current + step + shown.length) % Math.max(1, shown.length));
    } else if (e.key === "Enter" && shown[current]) {
      e.preventDefault();
      onPick(shown[current].kind);
    }
  };

  const row = (k: (typeof KINDS)[number]) => {
    const index = shown.indexOf(k);
    return (
      <li key={k.kind} role="option" aria-selected={index === current}>
        <button
          type="button"
          onClick={() => onPick(k.kind)}
          onMouseEnter={() => setActive(index)}
          className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 text-left ${
            index === current ? "bg-highlight" : ""
          }`}
        >
          <k.icon className="h-4 w-4 shrink-0 text-cobalt" aria-hidden="true" />
          <span className="text-sm font-bold">{k.name}</span>
          <span className="ml-auto truncate pl-2 text-xs text-muted">{k.hint}</span>
        </button>
      </li>
    );
  };

  return (
    <div className="fixed inset-0 z-40" onKeyDown={onKey}>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="animate-fade absolute inset-0 h-full w-full cursor-default bg-ink/40 md:bg-transparent"
      />
      <div
        role="dialog"
        aria-label="Add a card"
        className="animate-sheet-up md:animate-pop absolute inset-x-0 bottom-0 flex max-h-[80dvh] flex-col rounded-t-2xl border-t-[1.5px] border-ink bg-paper p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:inset-x-auto md:bottom-auto md:right-4 md:top-[7.5rem] md:max-h-[min(34rem,calc(100dvh-9rem))] md:w-80 md:rounded-2xl md:border-[1.5px] md:shadow-hard"
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            className="field !pl-9"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            placeholder="What kind of card?"
            aria-label="Search the kinds of cards"
            autoComplete="off"
            autoFocus
          />
        </div>
        <ul role="listbox" aria-label="Kinds of cards" className="mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {q
            ? shown.map(row)
            : GROUPS.map((group) => (
                <li key={group} role="presentation">
                  <p className="px-2 pb-1 pt-2 text-[11px] font-bold uppercase tracking-widest text-muted">{group}</p>
                  <ul role="presentation">{KINDS.filter((k) => k.group === group).map(row)}</ul>
                </li>
              ))}
          {shown.length === 0 && (
            <li className="px-2 py-3 text-sm text-muted">
              No card like that. Try describing it in the ask bar and {BRAND.name} picks one.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

/**
 * Focus: one card on its own in the middle of the screen, with who it's
 * waiting on, its history, and everything you can do to it.
 */
export function CardDetailSheet({
  card,
  onClose,
  onEdit,
  onShare,
  onStyle,
}: {
  card: Card;
  onClose: () => void;
  onEdit: () => void;
  onShare: () => void;
  onStyle: () => void;
}) {
  const { group, me, now, dispatch, toast } = useGroup();
  const [confirming, setConfirming] = useState(false);
  const info = KIND[card.kind];
  const answered = new Set(answeredBy(card) ?? []);
  const showWaiting = isAnswerable(card) && !isDone(card, now);
  const waiting = group.members.filter((m) => !answered.has(m.id));
  const history = group.log.filter((e) => e.cardId === card.id);
  const creator = memberById(group.members, card.createdBy);
  const pinFull = !card.pinned && group.cards.filter((c) => c.pinned).length >= MAX_PINNED;
  const index = group.cards.findIndex((c) => c.id === card.id);

  return (
    <Sheet title={info.name} onClose={onClose} variant="center">
      <div className="pl-2 pt-5">
        <CardView card={card} bare />
      </div>

      {showWaiting && (
        <section className="mt-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold">
              {waiting.length === 0 ? "Everyone has answered" : `Waiting on ${waiting.length}`}
            </h3>
            {waiting.length > 0 && (
              <button type="button" className="btn btn-sm btn-yellow" onClick={onShare}>
                Nudge the chat
              </button>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {group.members.map((m) => {
              const owes = !answered.has(m.id);
              return (
                <span
                  key={m.id}
                  className={`inline-flex items-center gap-1.5 rounded-full border-[1.5px] py-0.5 pl-0.5 pr-2.5 text-sm ${
                    owes ? "border-ink bg-highlight font-semibold" : "border-ink/20 bg-white text-muted"
                  }`}
                >
                  <Avatar member={m} size="md" />
                  {m.id === me ? "You" : m.short}
                </span>
              );
            })}
          </div>
        </section>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" className="btn btn-ghost" onClick={onShare}>
          <Share2 className="h-4 w-4" aria-hidden="true" />
          Share
        </button>
        {canEdit(card) && (
          <button type="button" className="btn btn-ghost" onClick={onEdit}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Edit
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={onStyle}>
          <Palette className="h-4 w-4" aria-hidden="true" />
          Colour and stickers
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={index <= 0}
          onClick={() => dispatch({ type: "card.move", cardId: card.id, beforeId: group.cards[index - 1].id })}
        >
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
          Move earlier
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={index < 0 || index >= group.cards.length - 1}
          onClick={() => dispatch({ type: "card.move", cardId: card.id, beforeId: group.cards[index + 2]?.id ?? null })}
        >
          <ArrowDown className="h-4 w-4" aria-hidden="true" />
          Move later
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          aria-pressed={Boolean(card.pinned)}
          onClick={() => {
            if (pinFull) return toast(`Only ${MAX_PINNED} cards can be pinned. Unpin one first.`);
            dispatch({ type: "card.pin", cardId: card.id, pinned: !card.pinned });
          }}
        >
          <Pin className="h-4 w-4" fill={card.pinned ? "currentColor" : "none"} aria-hidden="true" />
          {card.pinned ? "Unpin" : "Pin"}
        </button>
      </div>

      <section className="mt-5">
        <h3 className="font-display text-lg font-bold">History</h3>
        {history.length === 0 ? (
          <p className="mt-1 text-sm text-muted">{BRAND.name} hasn&apos;t had to do anything for this card yet.</p>
        ) : (
          <ul className="mt-2 space-y-2.5">
            {history.map((entry) => (
              <li key={entry.id} className="relative pl-5 text-sm">
                <span className="absolute left-0 top-1.5 h-2.5 w-2.5 rounded-full border-[1.5px] border-ink bg-cobalt" />
                <span className="mr-1.5 rounded bg-cobalt px-1 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                  {BRAND.name}
                </span>
                {entry.text}
                <span className="block text-xs text-muted">
                  {ago(entry.at, now)}
                  {group.demo && ` · ${entry.emails} ${entry.emails === 1 ? "email" : "emails"}`}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-muted">
          Added by {card.createdBy === me ? "you" : (creator?.name ?? BRAND.name)} {ago(card.createdAt, now)}
          {card.closesAt ? ` · ${card.closedAt ? "closed" : "closes"} ${fmtDateTime(card.closedAt ?? card.closesAt)}` : ""}
        </p>
      </section>

      <button
        type="button"
        className={`mt-6 inline-flex items-center gap-1.5 text-sm font-semibold ${confirming ? "text-danger" : "text-muted hover:text-danger"}`}
        onClick={() => {
          if (!confirming) return setConfirming(true);
          dispatch({ type: "card.remove", cardId: card.id });
          toast("Card removed.");
          onClose();
        }}
      >
        <Trash2 className="h-4 w-4" />
        {confirming ? "Tap again to remove it for everyone" : "Remove this card"}
      </button>
    </Sheet>
  );
}
