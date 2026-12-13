"use client";

import { ArrowUp, AudioLines, LoaderCircle, Mic, Sparkles, Square } from "lucide-react";
import { useCallback, useState } from "react";
import { BRAND } from "@/lib/brand";
import { currencyOf } from "@/lib/money";
import { answersToActions } from "@/lib/planner/answers";
import { understand } from "@/lib/planner/client";
import { materialize } from "@/lib/planner/materialize";
import type { PlanDraft } from "@/lib/planner/schema";
import { useGroup } from "@/lib/store";
import { useVoice } from "./useVoice";

/** Examples to tap. The amounts are written in the group's own currency. */
function suggestions(code: string | undefined): string[] {
  const { symbol, quick } = currencyOf(code);
  return [
    "Plan dinner Saturday at 7, Thai or pizza",
    "Poll: pizza or tacos tonight?",
    "Who's in for hiking Sunday?",
    "Carpool to the lake on Saturday",
    `Chip in ${symbol}${quick[2] * 2} for the cabin deposit`,
    `Split the cabin: ${symbol}${quick[2] * 5}`,
  ];
}

/** "Voted Tacos. Posted: Who's driving?" Each part ends in a full stop unless it already ends a sentence. */
function sentences(parts: string[]): string {
  return parts.map((p) => (/[.?!]$/.test(p) ? p : `${p}.`)).join(" ");
}

/**
 * The ask bar pinned to the bottom of the board. Type or say what the group
 * needs, or answer what's already there ("I'm in for Saturday").
 */
export function Composer({
  onDraft,
  onPosted,
  floating = false,
}: {
  /** A whole plan (several cards) that was typed opens as a preview first. */
  onDraft: (draft: { plan: PlanDraft; source: "ai" | "rules" }) => void;
  /** A card that was posted straight away. This says which one. */
  onPosted: (cardId: string) => void;
  /** On the board the bar floats with nothing behind it. In the list it sits on a fade. */
  floating?: boolean;
}) {
  const { group, me, dispatch, newId, toast } = useGroup();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  /**
   * Act on one sentence and say what happened. Typed plans of several cards
   * stop for a look first. Spoken ones go straight up, because there is
   * nobody at the keyboard to press Post. Either way there is an Undo.
   */
  const handle = async (sentence: string, spoken: boolean): Promise<string> => {
    const result = await understand(sentence, group);
    const done = answersToActions(group, me, result.answers, newId);
    done.actions.forEach(dispatch);
    const said = [...done.said];

    const drafts = result.plan.cards;
    if (drafts.length > 1 && !spoken) {
      onDraft({ plan: result.plan, source: result.source });
      if (said.length) toast(sentences(said));
      return said.length ? `${sentences(said)} Check the ${drafts.length} cards.` : `Check the ${drafts.length} cards.`;
    }
    if (drafts.length > 0) {
      const cards = materialize(result.plan, { group, actor: me, now: Date.now(), newId });
      if (cards.length > 0) {
        dispatch({ type: "cards.post", cards });
        onPosted(cards[0].id);
        said.push(
          cards.length === 1
            ? `Posted: ${cards[0].title}`
            : `Posted ${cards.length} cards${result.plan.plan ? ` for ${result.plan.plan}` : ""}`,
        );
        toast(sentences(said), {
          label: "Undo",
          run: () => cards.forEach((card) => dispatch({ type: "card.remove", cardId: card.id })),
        });
        return sentences(said);
      }
    }

    if (said.length === 0) {
      const sorry = "Couldn't turn that into anything. Try saying it another way.";
      toast(sorry);
      return sorry;
    }
    toast(sentences(said));
    return sentences(said);
  };

  const submit = async (value: string) => {
    const sentence = value.trim();
    if (!sentence || busy) return;
    setBusy(true);
    try {
      await handle(sentence, false);
      setText("");
    } finally {
      setBusy(false);
    }
  };

  const onProblem = useCallback((message: string) => toast(message), [toast]);
  const voice = useVoice((sentence) => handle(sentence, true), onProblem);
  const working = busy || voice.busy;

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-30 ${
        floating ? "" : "bg-gradient-to-t from-paper via-paper/95 to-paper/0 pt-8"
      }`}
    >
      <div className="pointer-events-auto mx-auto max-w-xl px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {voice.active ? (
          <div
            className="animate-land mb-2 rounded-2xl border-[1.5px] border-ink bg-ink px-4 py-3 text-white shadow-hard"
            role="status"
            aria-live="polite"
          >
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white/70">
              {voice.busy ? (
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <AudioLines className="h-4 w-4 animate-pulse text-highlight motion-reduce:animate-none" aria-hidden="true" />
              )}
              {voice.busy ? "On it" : "Listening"}
            </p>
            <p className="mt-1.5 min-h-7 font-display text-xl font-bold leading-snug">
              {voice.hearing || (voice.busy && voice.last ? voice.last.said : "") || (
                <span className="text-white/50">Say what the group needs</span>
              )}
            </p>
            {voice.last && !voice.hearing && !voice.busy && (
              <p className="mt-1 text-sm text-highlight">{voice.last.reply}</p>
            )}
            <p className="mt-2 text-xs text-white/60">
              Try &ldquo;I&apos;m in for Saturday&rdquo; or &ldquo;poll: pizza or tacos&rdquo;. Say &ldquo;stop&rdquo; to
              finish.
            </p>
          </div>
        ) : (
          <div className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 pb-2">
            {suggestions(group.currency).map((s) => (
              <button
                key={s}
                type="button"
                disabled={working}
                onClick={() => void submit(s)}
                className="shrink-0 rounded-full border-[1.5px] border-ink bg-white px-3 py-1.5 text-xs font-semibold shadow-[1px_1px_0_#1d1b18] active:translate-x-px active:translate-y-px active:shadow-none"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(text);
          }}
          className={`relative flex items-center gap-1 overflow-hidden rounded-2xl border-[1.5px] border-ink bg-white py-1.5 pl-3 pr-1.5 shadow-hard ${busy ? "animate-pulse-ring" : ""}`}
        >
          {busy && <span className="shimmer pointer-events-none absolute inset-0" />}
          <Sparkles className="relative h-5 w-5 shrink-0 text-cobalt" aria-hidden="true" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={working}
            maxLength={400}
            enterKeyHint="send"
            autoComplete="off"
            aria-label={`Ask ${BRAND.name}`}
            placeholder={busy ? "Working on it…" : `Ask ${BRAND.name}: "poll for Saturday dinner"`}
            className="relative min-w-0 flex-1 bg-transparent px-1.5 py-2 text-base outline-none placeholder:text-muted/70"
          />
          {voice.supported && (
            <button
              type="button"
              onClick={voice.active ? voice.stop : voice.start}
              disabled={busy}
              aria-label={voice.active ? "Stop voice mode" : "Start voice mode"}
              aria-pressed={voice.active}
              className={`relative flex h-10 w-10 items-center justify-center rounded-xl ${
                voice.active ? "bg-danger text-white" : "text-ink hover:bg-ink/[0.06]"
              }`}
            >
              {voice.active ? <Square className="h-4 w-4" fill="currentColor" /> : <Mic className="h-5 w-5" />}
            </button>
          )}
          <button
            type="submit"
            disabled={working || !text.trim()}
            aria-label="Send"
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-ink bg-cobalt text-white disabled:border-transparent disabled:bg-cobalt/40"
          >
            {busy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <ArrowUp className="h-5 w-5" strokeWidth={2.5} />}
          </button>
        </form>
      </div>
    </div>
  );
}
