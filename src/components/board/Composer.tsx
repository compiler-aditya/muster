"use client";

import { ArrowUp, LoaderCircle, Mic, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BRAND } from "@/lib/brand";
import { draftFromText } from "@/lib/planner/client";
import type { PlanDraft } from "@/lib/planner/schema";
import { useGroup } from "@/lib/store";

const SUGGESTIONS = [
  "Plan dinner Saturday at 7, Thai or pizza",
  "Poll: pizza or tacos tonight?",
  "Who's in for hiking Sunday?",
  "Spin the wheel: who's driving?",
  "Find a weekend for the lake",
  "Split the cabin: $240",
];

// The Web Speech API isn't in TypeScript's DOM types yet.
interface Recognition {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type RecognitionCtor = new () => Recognition;

function speechCtor(): RecognitionCtor | undefined {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/** The ask bar pinned to the bottom of the board. */
export function Composer({ onDraft }: { onDraft: (draft: { plan: PlanDraft; source: "ai" | "rules" }) => void }) {
  const { group, toast } = useGroup();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const [listening, setListening] = useState(false);
  const recognition = useRef<Recognition | null>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => setCanSpeak(Boolean(speechCtor())));
    return () => {
      cancelAnimationFrame(id);
      recognition.current?.stop();
    };
  }, []);

  const submit = async (value: string) => {
    const sentence = value.trim();
    if (!sentence || busy) return;
    setBusy(true);
    try {
      const draft = await draftFromText(
        sentence,
        group.members.map((m) => m.short),
      );
      if (draft.plan.cards.length === 0) {
        toast("Couldn't turn that into a card. Try saying it another way.");
        return;
      }
      setText("");
      onDraft(draft);
    } finally {
      setBusy(false);
    }
  };

  const toggleMic = () => {
    if (listening) return recognition.current?.stop();
    const Ctor = speechCtor();
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = navigator.language || "en-US";
    rec.interimResults = true;
    rec.onresult = (e) => {
      const said = Array.from(e.results, (r) => r[0].transcript).join(" ");
      setText(said.trim());
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => {
      setListening(false);
      toast("Couldn't hear that. Check microphone access.");
    };
    recognition.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-paper via-paper/95 to-paper/0 pt-8">
      <div className="pointer-events-auto mx-auto max-w-xl px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 pb-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              disabled={busy}
              onClick={() => void submit(s)}
              className="shrink-0 rounded-full border-[1.5px] border-ink bg-white px-3 py-1.5 text-xs font-semibold shadow-[1px_1px_0_#1d1b18] active:translate-x-px active:translate-y-px active:shadow-none"
            >
              {s}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(text);
          }}
          className={`relative flex items-center gap-1 overflow-hidden rounded-2xl border-[1.5px] border-ink bg-white py-1.5 pl-3 pr-1.5 shadow-hard ${busy ? "animate-pulse-ring" : ""}`}
        >
          {busy && <span className="shimmer pointer-events-none absolute inset-0" />}
          <Sparkles className="relative h-5 w-5 shrink-0 text-cobalt" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={busy}
            maxLength={400}
            enterKeyHint="send"
            autoComplete="off"
            aria-label={`Ask ${BRAND.name}`}
            placeholder={
              busy ? "Drafting your cards…" : listening ? "Listening…" : `Ask ${BRAND.name}: "poll for Saturday dinner"`
            }
            className="relative min-w-0 flex-1 bg-transparent px-1.5 py-2 text-base outline-none placeholder:text-muted/70"
          />
          {canSpeak && (
            <button
              type="button"
              onClick={toggleMic}
              disabled={busy}
              aria-label={listening ? "Stop listening" : "Speak instead of typing"}
              aria-pressed={listening}
              className={`relative rounded-xl p-2 ${listening ? "bg-danger text-white" : "text-ink hover:bg-ink/[0.06]"}`}
            >
              <Mic className="h-5 w-5" />
            </button>
          )}
          <button
            type="submit"
            disabled={busy || !text.trim()}
            aria-label="Draft cards"
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-ink bg-cobalt text-white disabled:border-transparent disabled:bg-cobalt/40"
          >
            {busy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <ArrowUp className="h-5 w-5" strokeWidth={2.5} />}
          </button>
        </form>
      </div>
    </div>
  );
}
