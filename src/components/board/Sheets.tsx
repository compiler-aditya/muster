"use client";

import { Pin, Trash2 } from "lucide-react";
import { useState } from "react";
import { CardView } from "@/components/cards/CardView";
import { Avatar } from "@/components/ui/Avatar";
import { Sheet } from "@/components/ui/Sheet";
import { BRAND } from "@/lib/brand";
import { KIND, KINDS } from "@/lib/kinds";
import type { DraftKind } from "@/lib/planner/schema";
import { answeredBy, isAnswerable, isDone, MAX_PINNED, memberById } from "@/lib/selectors";
import { useGroup } from "@/lib/store";
import { ago, fmtDateTime } from "@/lib/time";
import type { Card } from "@/lib/types";

const GROUPS = ["Decide", "Plan", "Keep in touch"] as const;

/** "Make a card yourself": pick one of the thirteen kinds. */
export function MakeCardSheet({ onClose, onPick }: { onClose: () => void; onPick: (kind: DraftKind) => void }) {
  return (
    <Sheet title="Make a card" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">
        Or just describe it in the ask bar and {BRAND.name} picks the right card.
      </p>
      {GROUPS.map((group) => (
        <div key={group} className="mb-4">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-muted">{group}</p>
          <div className="grid grid-cols-2 gap-2.5">
            {KINDS.filter((k) => k.group === group).map((k) => (
              <button
                key={k.kind}
                type="button"
                onClick={() => onPick(k.kind)}
                className="paper-card p-3 text-left transition-transform active:translate-x-0.5 active:translate-y-0.5 active:shadow-none"
              >
                <k.icon className="h-5 w-5 text-cobalt" />
                <span className="mt-1.5 block font-display text-base font-bold leading-tight">{k.name}</span>
                <span className="block text-xs text-muted">{k.hint}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </Sheet>
  );
}

/** One card up close: who it's waiting on, its history, pin and remove. */
export function CardDetailSheet({ card, onClose }: { card: Card; onClose: () => void }) {
  const { group, me, now, dispatch, toast } = useGroup();
  const [confirming, setConfirming] = useState(false);
  const info = KIND[card.kind];
  const answered = new Set(answeredBy(card) ?? []);
  const showWaiting = isAnswerable(card) && !isDone(card, now);
  const waiting = group.members.filter((m) => !answered.has(m.id));
  const history = group.log.filter((e) => e.cardId === card.id);
  const creator = memberById(group.members, card.createdBy);
  const pinFull = !card.pinned && group.cards.filter((c) => c.pinned).length >= MAX_PINNED;

  return (
    <Sheet title={info.name} onClose={onClose}>
      <CardView card={card} bare />

      {showWaiting && (
        <section className="mt-5">
          <h3 className="font-display text-lg font-bold">
            {waiting.length === 0 ? "Everyone has answered" : `Waiting on ${waiting.length}`}
          </h3>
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

      <button
        type="button"
        className="btn btn-ghost mt-5"
        onClick={() => {
          if (pinFull) return toast(`Only ${MAX_PINNED} cards can be pinned. Unpin one first.`);
          dispatch({ type: "card.pin", cardId: card.id, pinned: !card.pinned });
        }}
      >
        <Pin className="h-4 w-4" fill={card.pinned ? "currentColor" : "none"} />
        {card.pinned ? "Unpin" : "Pin to top for everyone"}
      </button>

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
                  {ago(entry.at, now)} · {entry.emails} {entry.emails === 1 ? "email" : "emails"}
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
