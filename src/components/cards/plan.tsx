"use client";

import { Check, Plus } from "lucide-react";
import { useState } from "react";
import { Avatar, AvatarStack } from "@/components/ui/Avatar";
import { currencyOf } from "@/lib/money";
import { memberById, nameOf, settleUp, splitTotal } from "@/lib/selectors";
import { newId, useGroup } from "@/lib/store";
import { atTime, DAY, fmtLongDate, fmtTime, HOUR, MIN, money } from "@/lib/time";
import type {
  BringCard,
  CountdownCard,
  ItineraryCard,
  Member,
  RsvpCard,
  RsvpValue,
  SplitCard,
  TodosCard,
} from "@/lib/types";
import { AddLine } from "./CardShell";
import { PaySheet } from "./PaySheet";

const RSVP: { value: RsvpValue; label: string; on: string }[] = [
  { value: "in", label: "I'm in", on: "border-done bg-done/15 ring-2 ring-done/25" },
  { value: "maybe", label: "Maybe", on: "border-ink bg-highlight" },
  { value: "out", label: "Can't", on: "border-danger bg-blush" },
];

export function RsvpBody({ card }: { card: RsvpCard }) {
  const { group, me, dispatch } = useGroup();
  const mine = card.responses[me];
  const by = (value: RsvpValue) => group.members.filter((m) => card.responses[m.id] === value);
  const rows: [string, Member[]][] = [
    ["In", by("in")],
    ["Maybe", by("maybe")],
    ["Can't", by("out")],
  ];

  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {RSVP.map((r) => (
          <button
            key={r.value}
            type="button"
            aria-pressed={mine === r.value}
            onClick={() => dispatch({ type: "rsvp.set", cardId: card.id, value: r.value })}
            className={`rounded-xl border-[1.5px] px-2 py-2 text-sm font-semibold transition-colors ${
              mine === r.value ? r.on : "border-ink hover:bg-ink/[0.03]"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>
      <div className="mt-3 space-y-1.5">
        {rows.map(
          ([label, members]) =>
            members.length > 0 && (
              <div key={label} className="flex items-center gap-2 text-xs">
                <span className="w-11 shrink-0 font-bold uppercase tracking-wider text-muted">{label}</span>
                <AvatarStack members={members} />
                <span className="truncate text-muted">
                  {members.map((m) => (m.id === me ? "You" : m.short)).join(", ")}
                </span>
              </div>
            ),
        )}
        {Object.keys(card.responses).length === 0 && (
          <p className="text-xs text-muted">Nobody has answered yet. Be the first.</p>
        )}
      </div>
    </>
  );
}

export function CountdownBody({ card }: { card: CountdownCard }) {
  const { now } = useGroup();
  const diff = card.at - now;
  const days = Math.round((atTime(card.at, 0) - atTime(now, 0)) / DAY);

  let big: string;
  let unit: string;
  if (diff <= 0) {
    big = "🎉";
    unit = "It's on";
  } else if (days >= 1) {
    big = String(days);
    unit = days === 1 ? "Day to go" : "Days to go";
  } else if (diff >= HOUR) {
    const hours = Math.ceil(diff / HOUR);
    big = String(hours);
    unit = hours === 1 ? "Hour to go" : "Hours to go";
  } else {
    big = String(Math.max(1, Math.ceil(diff / MIN)));
    unit = "Min to go";
  }

  return (
    <div className="relative flex overflow-hidden rounded-xl border-[1.5px] border-ink bg-cobalt text-white">
      <span className="absolute -left-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border-[1.5px] border-ink bg-white" />
      <span className="absolute -right-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border-[1.5px] border-ink bg-white" />
      <div className="flex w-28 shrink-0 flex-col items-center justify-center px-3 py-3">
        <span className="font-display text-4xl font-extrabold leading-none tabular-nums">{big}</span>
        <span className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/85">{unit}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center border-l-[1.5px] border-dashed border-white/50 py-3 pl-4 pr-5">
        <span className="text-[10px] font-bold uppercase tracking-widest text-white/75">
          {card.label ?? "Save the date"}
        </span>
        <span className="font-display text-lg font-bold leading-tight">{fmtLongDate(card.at)}</span>
        <span className="text-sm text-white/85">{fmtTime(card.at)}</span>
      </div>
    </div>
  );
}

function Claimer({ name, mine, onRelease }: { name: string; mine: boolean; onRelease: () => void }) {
  const cls = "font-display text-sm font-semibold italic text-cobalt";
  return mine ? (
    <button type="button" onClick={onRelease} title="Tap to give it back" className={`${cls} underline decoration-dotted underline-offset-4`}>
      {name}
    </button>
  ) : (
    <span className={cls}>{name}</span>
  );
}

export function BringBody({ card }: { card: BringCard }) {
  const { group, me, dispatch } = useGroup();
  const open = card.items.filter((i) => !i.by).length;

  return (
    <>
      {card.items.length > 0 && (
        <ul className="divide-y divide-dashed divide-ink/30 rounded-xl border-[1.5px] border-ink">
          {card.items.map((item) => (
            <li key={item.id} className="flex min-h-11 items-center gap-2 px-3 py-1.5">
              <span className="flex-1 text-sm font-semibold">{item.label}</span>
              {item.by ? (
                <Claimer
                  name={nameOf(group.members, item.by, me)}
                  mine={item.by === me}
                  onRelease={() => dispatch({ type: "bring.claim", cardId: card.id, itemId: item.id })}
                />
              ) : (
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => dispatch({ type: "bring.claim", cardId: card.id, itemId: item.id })}
                >
                  I&apos;ll bring it
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <AddLine
        placeholder="Add something to bring"
        onAdd={(label) => dispatch({ type: "bring.add", cardId: card.id, itemId: newId(), label })}
      />
      <p className="mt-2 text-xs text-muted">
        {card.items.length === 0
          ? "Nothing on the list yet."
          : open === 0
            ? "Everything is covered."
            : `${open} still ${open === 1 ? "needs" : "need"} someone`}
      </p>
    </>
  );
}

export function TodosBody({ card }: { card: TodosCard }) {
  const { group, me, dispatch } = useGroup();
  const done = card.items.filter((i) => i.done).length;
  const total = card.items.length;

  return (
    <>
      <div className="h-2 overflow-hidden rounded-full border-[1.5px] border-ink bg-white">
        <div
          className="h-full bg-done transition-[width] duration-300"
          style={{ width: total ? `${(done / total) * 100}%` : "0%" }}
        />
      </div>
      <ul className="mt-2 space-y-2">
        {card.items.map((item) => (
          <li key={item.id} className="flex min-h-11 items-center gap-2.5 rounded-xl border-[1.5px] border-ink px-3 py-1.5">
            <button
              type="button"
              role="checkbox"
              aria-checked={item.done}
              aria-label={`Mark ${item.label} ${item.done ? "not done" : "done"}`}
              onClick={() => dispatch({ type: "todos.toggle", cardId: card.id, itemId: item.id })}
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-[1.5px] ${
                item.done ? "border-done bg-done/20 text-done" : "border-ink bg-white"
              }`}
            >
              {item.done && <Check className="animate-pop h-3.5 w-3.5" strokeWidth={3.5} />}
            </button>
            <span className={`flex-1 text-sm font-semibold ${item.done ? "text-muted line-through" : ""}`}>
              {item.label}
            </span>
            {item.by ? (
              <Claimer
                name={nameOf(group.members, item.by, me)}
                mine={item.by === me && !item.done}
                onRelease={() => dispatch({ type: "todos.claim", cardId: card.id, itemId: item.id })}
              />
            ) : (
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => dispatch({ type: "todos.claim", cardId: card.id, itemId: item.id })}
              >
                I&apos;ll do it
              </button>
            )}
          </li>
        ))}
      </ul>
      <AddLine
        placeholder="Add a to-do"
        onAdd={(label) => dispatch({ type: "todos.add", cardId: card.id, itemId: newId(), label })}
      />
      <p className="mt-2 text-xs text-muted">
        {total === 0 ? "No to-dos yet." : `${done} of ${total} done`}
      </p>
    </>
  );
}

export function ItineraryBody({ card }: { card: ItineraryCard }) {
  if (card.stops.length === 0) return <p className="text-sm text-muted">No stops yet.</p>;
  return (
    <ol className="relative ml-1.5 space-y-3 border-l-[1.5px] border-ink pl-4">
      {card.stops.map((stop, i) => (
        <li key={stop.id} className="relative">
          <span
            className={`absolute -left-[22.5px] top-1 h-3 w-3 rounded-full border-[1.5px] border-ink ${
              i === 0 ? "bg-cobalt" : "bg-white"
            }`}
          />
          {stop.time && (
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{stop.time}</p>
          )}
          <p className="text-sm font-semibold">{stop.label}</p>
        </li>
      ))}
    </ol>
  );
}

export function SplitBody({ card }: { card: SplitCard }) {
  const { group, me, dispatch } = useGroup();
  const [adding, setAdding] = useState(false);
  const [paying, setPaying] = useState<{ to: string; cents: number } | null>(null);
  const payee = paying ? memberById(group.members, paying.to) : undefined;
  const total = splitTotal(card);
  const n = group.members.length;
  const transfers = settleUp(card, group.members);

  return (
    <>
      <div className="flex items-end justify-between rounded-xl border-[1.5px] border-ink bg-sand px-3 py-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted">Total</p>
          <p className="font-display text-3xl font-extrabold leading-none tabular-nums">{money(total, group.currency)}</p>
        </div>
        <p className="text-right text-xs text-muted">
          {money(Math.round(total / Math.max(1, n)), group.currency)} each
          <br />
          split {n} ways
        </p>
      </div>

      {card.expenses.length > 0 && (
        <ul className="mt-2.5 space-y-1.5">
          {card.expenses.map((e) => {
            const payer = memberById(group.members, e.by);
            return (
              <li key={e.id} className="flex items-center gap-2 text-sm">
                {payer && <Avatar member={payer} />}
                <span className="min-w-0 flex-1 truncate">
                  <b>{nameOf(group.members, e.by, me)}</b> paid for {e.label}
                </span>
                <span className="font-bold tabular-nums">{money(e.cents, group.currency)}</span>
              </li>
            );
          })}
        </ul>
      )}

      {transfers.length > 0 && (
        <div className="mt-2.5 rounded-xl border-[1.5px] border-dashed border-ink/40 px-3 py-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted">To settle up</p>
          <ul className="mt-1 space-y-0.5 text-sm">
            {transfers.map((t) => (
              <li key={`${t.from}-${t.to}`}>
                <b>{nameOf(group.members, t.from, me)}</b>{" "}
                <span className="text-muted">{t.from === me ? "pay" : "pays"}</span>{" "}
                <b>{t.to === me ? "you" : nameOf(group.members, t.to, me)}</b>{" "}
                <span className="hl font-bold tabular-nums">{money(t.cents, group.currency)}</span>
                {t.from === me && group.currency === "INR" && (
                  <button type="button" className="btn btn-sm btn-primary ml-2" onClick={() => setPaying(t)}>
                    Pay
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {adding ? (
        <form
          className="mt-2.5 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const label = String(data.get("label") ?? "").trim();
            const amount = Number(String(data.get("amount") ?? "").replace(/[^0-9.]/g, ""));
            if (!label || !Number.isFinite(amount) || amount <= 0) return;
            dispatch({
              type: "split.add",
              cardId: card.id,
              expenseId: newId(),
              label,
              cents: Math.round(amount * 100),
            });
            setAdding(false);
          }}
        >
          <div className="flex gap-2">
            <input name="label" className="field" placeholder="What for? e.g. groceries" maxLength={60} autoFocus required />
            <input name="amount" className="field !w-28" placeholder={`${currencyOf(group.currency).symbol}0`} inputMode="decimal" required />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary flex-1">
              Add it
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setAdding(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="btn btn-ghost mt-2.5 w-full" onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" />I paid for something
        </button>
      )}
      {paying && payee && (
        <PaySheet to={payee} cents={paying.cents} note={card.title} onClose={() => setPaying(null)} />
      )}
    </>
  );
}
