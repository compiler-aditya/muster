"use client";

import { Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { BRAND } from "@/lib/brand";
import { KIND } from "@/lib/kinds";
import { draftProblem, materialize } from "@/lib/planner/materialize";
import type { Draft, PlanDraft } from "@/lib/planner/schema";
import { useGroup } from "@/lib/store";

const LABEL = "mb-1 block text-[11px] font-bold uppercase tracking-wider text-muted";

const TITLE_HINT: Record<Draft["kind"], string> = {
  poll: "What are we voting on?",
  when: "Which day works?",
  wheel: "Who's driving?",
  rsvp: "Who's in for Saturday?",
  countdown: "Saturday dinner",
  bring: "What are we bringing?",
  todos: "Before we go",
  itinerary: "Saturday at the lake",
  split: "Trip costs",
  note: "Cabin rules",
  question: "Best thing you ate this month?",
  checkin: "7-day push-up challenge",
  photos: "Photos from the trip",
};

function ListField({
  label,
  values,
  onChange,
  placeholder,
  max = 12,
}: {
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  max?: number;
}) {
  return (
    <div>
      <span className={LABEL}>{label}</span>
      <div className="space-y-1.5">
        {values.map((value, i) => (
          <div key={i} className="flex gap-1.5">
            <input
              className="field !py-1.5"
              value={value}
              placeholder={`${placeholder} ${i + 1}`}
              maxLength={80}
              aria-label={`${label} ${i + 1}`}
              onChange={(e) => onChange(values.map((v, j) => (j === i ? e.target.value : v)))}
            />
            <button
              type="button"
              aria-label={`Remove ${value || `${placeholder} ${i + 1}`}`}
              onClick={() => onChange(values.filter((_, j) => j !== i))}
              className="shrink-0 rounded-lg px-2 text-muted hover:bg-ink/[0.06] hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      {values.length < max && (
        <button
          type="button"
          onClick={() => onChange([...values, ""])}
          className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold text-cobalt"
        >
          <Plus className="h-4 w-4" />
          Add
        </button>
      )}
    </div>
  );
}

/** "2026-12-19T19:00" for a datetime-local input, in the user's timezone. */
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function Fields({ draft, onChange }: { draft: Draft; onChange: (next: Draft) => void }) {
  switch (draft.kind) {
    case "poll":
      return (
        <ListField
          label="Options"
          values={draft.options}
          placeholder="Option"
          max={8}
          onChange={(options) => onChange({ ...draft, options })}
        />
      );
    case "when":
      return (
        <ListField
          label="Times to choose from"
          values={draft.slots}
          placeholder="Time"
          max={8}
          onChange={(slots) => onChange({ ...draft, slots })}
        />
      );
    case "wheel":
      return (
        <>
          <div>
            <span className={LABEL}>Who goes on the wheel</span>
            <select
              className="field !py-1.5"
              value={draft.source}
              aria-label="Who goes on the wheel"
              onChange={(e) =>
                onChange({
                  ...draft,
                  source: e.target.value as typeof draft.source,
                  names: e.target.value === "custom" && draft.names.length === 0 ? ["", ""] : draft.names,
                })
              }
            >
              <option value="members">Everyone in the group</option>
              <option value="going">Only people who said yes</option>
              <option value="custom">My own list</option>
            </select>
          </div>
          {draft.source === "custom" && (
            <ListField
              label="Names"
              values={draft.names}
              placeholder="Name"
              onChange={(names) => onChange({ ...draft, names })}
            />
          )}
        </>
      );
    case "countdown":
      return (
        <div>
          <span className={LABEL}>When</span>
          <input
            type="datetime-local"
            className="field !py-1.5"
            aria-label="When"
            value={toLocalInput(draft.at)}
            onChange={(e) => {
              const d = new Date(e.target.value);
              onChange({ ...draft, at: Number.isNaN(d.getTime()) ? "" : d.toISOString() });
            }}
          />
        </div>
      );
    case "bring":
      return (
        <ListField
          label="Things to bring"
          values={draft.items}
          placeholder="Item"
          onChange={(items) => onChange({ ...draft, items })}
        />
      );
    case "todos":
      return (
        <ListField
          label="To-dos"
          values={draft.items}
          placeholder="To-do"
          onChange={(items) => onChange({ ...draft, items })}
        />
      );
    case "itinerary":
      return (
        <div>
          <span className={LABEL}>Stops</span>
          <div className="space-y-1.5">
            {draft.stops.map((stop, i) => (
              <div key={i} className="flex gap-1.5">
                <input
                  className="field !w-24 shrink-0 !py-1.5"
                  value={stop.time}
                  placeholder="8:00 AM"
                  maxLength={20}
                  aria-label={`Stop ${i + 1} time`}
                  onChange={(e) =>
                    onChange({
                      ...draft,
                      stops: draft.stops.map((s, j) => (j === i ? { ...s, time: e.target.value } : s)),
                    })
                  }
                />
                <input
                  className="field !py-1.5"
                  value={stop.label}
                  placeholder="What happens"
                  maxLength={80}
                  aria-label={`Stop ${i + 1}`}
                  onChange={(e) =>
                    onChange({
                      ...draft,
                      stops: draft.stops.map((s, j) => (j === i ? { ...s, label: e.target.value } : s)),
                    })
                  }
                />
                <button
                  type="button"
                  aria-label={`Remove stop ${i + 1}`}
                  onClick={() => onChange({ ...draft, stops: draft.stops.filter((_, j) => j !== i) })}
                  className="shrink-0 rounded-lg px-2 text-muted hover:bg-ink/[0.06] hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => onChange({ ...draft, stops: [...draft.stops, { time: "", label: "" }] })}
            className="mt-1.5 inline-flex items-center gap-1 text-sm font-semibold text-cobalt"
          >
            <Plus className="h-4 w-4" />
            Add a stop
          </button>
        </div>
      );
    case "split":
      return (
        <p className="text-sm text-muted">
          {draft.expenses.length === 0
            ? "Starts empty. Anyone can add what they paid once it's posted."
            : draft.expenses.map((e) => `${e.label} $${e.amount.toFixed(2)}`).join(" · ")}
        </p>
      );
    case "note":
      return (
        <div>
          <span className={LABEL}>The note</span>
          <textarea
            className="field min-h-24"
            value={draft.body}
            maxLength={400}
            aria-label="The note"
            placeholder="What should everyone see?"
            onChange={(e) => onChange({ ...draft, body: e.target.value })}
          />
        </div>
      );
    case "checkin":
      return (
        <div>
          <span className={LABEL}>How many days</span>
          <input
            type="number"
            min={2}
            max={31}
            className="field !w-28 !py-1.5"
            aria-label="How many days"
            value={draft.days}
            onChange={(e) => onChange({ ...draft, days: Math.min(31, Math.max(2, Number(e.target.value) || 7)) })}
          />
        </div>
      );
    default:
      return null;
  }
}

/**
 * The preview. Every draft opens here first, as something you can edit, and
 * nothing reaches the group until you tap Post.
 */
export function DraftSheet({
  initial,
  source,
  onClose,
  onPosted,
}: {
  initial: PlanDraft;
  source: "ai" | "rules" | "manual";
  onClose: () => void;
  onPosted: (firstCardId: string) => void;
}) {
  const { group, me, now, dispatch, newId, toast } = useGroup();
  const [plan, setPlan] = useState(initial);

  const problems = plan.cards.map((d) => draftProblem(d, now));
  const firstProblem = problems.find(Boolean);
  const count = plan.cards.length;

  const post = () => {
    const cards = materialize(plan, { group, actor: me, now: Date.now(), newId });
    if (cards.length === 0) return;
    dispatch({ type: "cards.post", cards });
    toast(cards.length === 1 ? "Posted. Everyone can see it." : `Posted ${cards.length} cards. Everyone can see them.`);
    onPosted(cards[0].id);
  };

  return (
    <Sheet
      title={source === "manual" ? "Make a card" : count === 1 ? "Check the card" : `Check the ${count} cards`}
      onClose={onClose}
      footer={
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 text-xs text-muted">{firstProblem ?? "Nothing is posted until you tap Post."}</p>
          <button type="button" className="btn btn-primary btn-lg shrink-0" disabled={count === 0 || Boolean(firstProblem)} onClick={post}>
            {count > 1 ? `Post ${count} cards` : "Post"}
          </button>
        </div>
      }
    >
      {source !== "manual" && (
        <p className="mb-3 text-sm text-muted">
          {BRAND.name} drafted {count === 1 ? "this" : "these"} from your sentence. Change anything, or remove what you
          don&apos;t want.
        </p>
      )}
      {plan.plan && count > 1 && (
        <p className="mb-3 text-xs text-muted">
          Plan · <b className="text-ink">{plan.plan}</b>
        </p>
      )}
      <div className="space-y-3">
        {plan.cards.map((draft, i) => {
          const info = KIND[draft.kind];
          const Icon = info.icon;
          const change = (next: Draft) =>
            setPlan({ ...plan, cards: plan.cards.map((d, j) => (j === i ? next : d)) });
          return (
            <section key={i} className="paper-card animate-land space-y-3 p-3.5" style={{ animationDelay: `${i * 60}ms` }}>
              <div className="flex items-center justify-between">
                <span className="stamp">
                  <Icon className="h-3 w-3" strokeWidth={2.5} />
                  {info.stamp}
                </span>
                {count > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove the ${info.name} card`}
                    onClick={() => setPlan({ ...plan, cards: plan.cards.filter((_, j) => j !== i) })}
                    className="-mr-1 rounded-lg p-1.5 text-muted hover:bg-ink/[0.06] hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div>
                <span className={LABEL}>Title</span>
                <input
                  className="field font-display !text-lg font-bold"
                  value={draft.title}
                  maxLength={100}
                  aria-label="Title"
                  placeholder={TITLE_HINT[draft.kind]}
                  onChange={(e) => change({ ...draft, title: e.target.value })}
                />
              </div>
              <Fields draft={draft} onChange={change} />
              {problems[i] && <p className="text-xs font-semibold text-danger">{problems[i]}</p>}
            </section>
          );
        })}
      </div>
    </Sheet>
  );
}
