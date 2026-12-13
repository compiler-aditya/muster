"use client";

import { Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { CardView } from "@/components/cards/CardView";
import { BRAND } from "@/lib/brand";
import { blankDraft } from "@/lib/planner/materialize";
import type { PlanDraft } from "@/lib/planner/schema";
import { MAX_PINNED, sections } from "@/lib/selectors";
import { useGroup } from "@/lib/store";
import type { Card } from "@/lib/types";
import { Composer } from "./Composer";
import { DraftSheet } from "./DraftSheet";
import { CardDetailSheet, MakeCardSheet } from "./Sheets";

type DraftState = { plan: PlanDraft; source: "ai" | "rules" | "manual" };

function Section({
  title,
  note,
  highlight,
  rule,
  cards,
  onOpen,
}: {
  title: string;
  note?: string;
  highlight?: boolean;
  rule?: boolean;
  cards: Card[];
  onOpen: (id: string) => void;
}) {
  if (cards.length === 0) return null;
  return (
    <section className="mb-8">
      <div className="mb-4 flex items-baseline gap-2">
        <h2 className="font-display text-lg font-bold">
          <span className={highlight ? "hl" : ""}>{title}</span>
        </h2>
        {note && <span className="text-xs text-muted">{note}</span>}
        {rule && <span className="dotted-rule flex-1 self-center opacity-50" />}
      </div>
      <div className="grid items-start gap-x-4 gap-y-5 md:grid-cols-2">
        {cards.map((card) => (
          <CardView key={card.id} card={card} onOpen={() => onOpen(card.id)} />
        ))}
      </div>
    </section>
  );
}

function setCardParam(id: string | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set("card", id);
  else url.searchParams.delete("card");
  window.history.replaceState(null, "", url);
}

export function Board() {
  const { group, me, now } = useGroup();
  const [openId, setOpenId] = useState<string | null>(null);
  const [making, setMaking] = useState(false);
  const [draft, setDraft] = useState<DraftState | null>(null);

  // Deep link: /demo?card=<id> opens that card (used by the log's "open card").
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("card");
    if (!id) return;
    const frame = requestAnimationFrame(() => {
      setOpenId(id);
      document.getElementById(`card-${id}`)?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const open = useCallback((id: string | null) => {
    setOpenId(id);
    setCardParam(id);
  }, []);
  const closeDetail = useCallback(() => open(null), [open]);
  const closeDraft = useCallback(() => setDraft(null), []);
  const closeMaking = useCallback(() => setMaking(false), []);

  const s = sections(group.cards, me, now);
  const openCard = openId ? group.cards.find((c) => c.id === openId) : undefined;

  return (
    <>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-48 pt-6">
        {group.cards.length === 0 && (
          <div className="paper-card mx-auto mt-10 max-w-md p-6 text-center">
            <p className="font-display text-2xl font-bold">A clean slate.</p>
            <p className="mt-1 text-sm text-muted">
              Say what your group needs in the bar below and {BRAND.name} drafts the cards.
            </p>
          </div>
        )}

        <Section
          title="Pinned"
          note={`${s.pinned.length} of ${MAX_PINNED}, for everyone`}
          cards={s.pinned}
          onOpen={open}
        />
        <Section
          title="Needs you"
          highlight
          note={`${s.needsYou.length} waiting on your answer`}
          cards={s.needsYou}
          onOpen={open}
        />
        {group.cards.length > 0 && s.needsYou.length === 0 && (
          <p className="mb-8 rounded-xl border-[1.5px] border-dashed border-ink/40 px-4 py-3 text-sm text-muted">
            <b className="text-ink">You&apos;re all caught up.</b> Nothing is waiting on your answer.
          </p>
        )}
        <Section title="On the board" cards={s.board} onOpen={open} />
        <Section title="Done" rule cards={s.done} onOpen={open} />

        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setMaking(true)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-muted hover:bg-ink/[0.06] hover:text-ink"
          >
            <Plus className="h-4 w-4" />
            Make a card yourself
          </button>
        </div>
      </main>

      <Composer onDraft={setDraft} />

      {openCard && <CardDetailSheet card={openCard} onClose={closeDetail} />}
      {making && (
        <MakeCardSheet
          onClose={closeMaking}
          onPick={(kind) => {
            setMaking(false);
            setDraft({ plan: { plan: null, cards: [blankDraft(kind, Date.now())] }, source: "manual" });
          }}
        />
      )}
      {draft && (
        <DraftSheet
          initial={draft.plan}
          source={draft.source}
          onClose={closeDraft}
          onPosted={(firstId) => {
            setDraft(null);
            // Wait a frame for the new cards to render, then bring the first one into view.
            requestAnimationFrame(() =>
              document.getElementById(`card-${firstId}`)?.scrollIntoView({ behavior: "smooth", block: "center" }),
            );
          }}
        />
      )}
    </>
  );
}
