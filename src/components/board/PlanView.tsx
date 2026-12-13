"use client";

import { ExternalLink, Share2 } from "lucide-react";
import { useMemo, useState } from "react";
import { BRAND } from "@/lib/brand";
import { planMessage, planSummaries, type PlanSummary } from "@/lib/plan";
import { useGroup } from "@/lib/store";
import { ShareSheet } from "./ShareSheet";

function PlanCard({
  plan,
  title,
  onOpen,
  onShare,
}: {
  plan: PlanSummary;
  title: string;
  onOpen: (cardId: string) => void;
  onShare: () => void;
}) {
  return (
    <section className="paper-card animate-land p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-2xl font-extrabold leading-tight tracking-tight">{title}</h2>
        <button type="button" className="btn btn-sm btn-ghost shrink-0" onClick={onShare}>
          <Share2 className="h-4 w-4" aria-hidden="true" />
          Share
        </button>
      </div>

      {plan.facts.length > 0 && (
        <dl className="mt-3 divide-y divide-dashed divide-ink/25">
          {plan.facts.map((fact, i) => (
            <div key={`${fact.cardId}-${fact.label}-${i}`} className="flex gap-3 py-2.5">
              <dt className="w-20 shrink-0 pt-0.5 text-[11px] font-bold uppercase tracking-wider text-muted">{fact.label}</dt>
              <dd className="min-w-0 flex-1">
                {fact.href ? (
                  <a
                    href={fact.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold underline decoration-2 underline-offset-4"
                  >
                    <span className="min-w-0 break-words">{fact.value}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpen(fact.cardId)}
                    className="break-words text-left font-semibold decoration-2 underline-offset-4 hover:underline"
                  >
                    {fact.value}
                  </button>
                )}
                {fact.detail && <p className="text-xs text-muted">{fact.detail}</p>}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {plan.open.length > 0 ? (
        <div className="mt-3 rounded-xl border-[1.5px] border-ink bg-highlight/40 px-3 py-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider">Still open</p>
          <ul className="mt-1 space-y-1">
            {plan.open.map((item) => (
              <li key={`${item.cardId}-${item.text}`}>
                <button
                  type="button"
                  onClick={() => onOpen(item.cardId)}
                  className="min-h-8 text-left text-sm decoration-2 underline-offset-4 hover:underline"
                >
                  {item.text}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">Nothing is waiting on anyone.</p>
      )}
    </section>
  );
}

/**
 * "The plan": what's settled and what's still open, one block per plan. The
 * answer to "wait, what are we doing?" without scrolling back through a chat.
 */
export function PlanView({ onOpen }: { onOpen: (cardId: string) => void }) {
  const { group, now, links, me } = useGroup();
  const plans = useMemo(() => planSummaries(group, now, { id: me, word: "you" }), [group, now, me]);
  const [sharing, setSharing] = useState<string | null>(null);
  // The same plan, worded for the chat: the sender is "me" there, not "you".
  const shared = useMemo(
    () => (sharing === null ? undefined : planSummaries(group, now, { id: me, word: "me" }).find((p) => p.name === sharing)),
    [group, now, me, sharing],
  );
  const titleOf = (plan: PlanSummary) => plan.name || (plans.some((p) => p.name) ? "Everything else" : group.name);

  if (plans.length === 0) {
    return (
      <div className="paper-card mx-auto mt-10 max-w-md p-6 text-center">
        <p className="font-display text-2xl font-bold">No plan yet.</p>
        <p className="mt-1 text-sm text-muted">
          Tell {BRAND.name} what you&apos;re planning in the bar below. The date, the place and who&apos;s in will collect
          here.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="mx-auto grid max-w-5xl items-start gap-5 lg:grid-cols-2">
        {plans.map((plan) => (
          <PlanCard
            key={plan.name}
            plan={plan}
            title={titleOf(plan)}
            onOpen={onOpen}
            onShare={() => setSharing(plan.name)}
          />
        ))}
      </div>
      {shared && (
        <ShareSheet
          title="Send the plan"
          onClose={() => setSharing(null)}
          choices={[{ id: "plan", label: "Plan", message: { text: planMessage(shared, group), ask: "The board:" }, path: links.board }]}
        />
      )}
    </>
  );
}
