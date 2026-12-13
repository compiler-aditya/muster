"use client";

import { Check, CircleCheck, FerrisWheel } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AvatarStack } from "@/components/ui/Avatar";
import { isClosed, pollTally, whenBest, whenTally } from "@/lib/selectors";
import { useGroup } from "@/lib/store";
import { fmtDateTime } from "@/lib/time";
import type { PollCard, WheelCard, WhenCard } from "@/lib/types";

export function PollBody({ card }: { card: PollCard }) {
  const { group, me, dispatch } = useGroup();
  const tally = pollTally(card);
  const voted = Object.keys(card.votes).length;
  const top = Math.max(1, ...tally.map((t) => t.count));
  const closed = isClosed(card);
  const voters = group.members.filter((m) => card.votes[m.id]);

  return (
    <>
      <div className="space-y-2">
        {tally.map((t) => {
          const mine = card.votes[me] === t.id;
          const winner = closed && card.winnerId === t.id;
          return (
            <button
              key={t.id}
              type="button"
              disabled={closed}
              aria-pressed={mine}
              onClick={() => dispatch({ type: "poll.vote", cardId: card.id, optionId: t.id })}
              className={`relative flex w-full items-center overflow-hidden rounded-xl border-[1.5px] px-3 py-2 text-left text-sm font-semibold transition-colors ${
                winner
                  ? "border-done bg-done/15"
                  : closed
                    ? "border-ink/40 text-muted"
                    : mine
                      ? "border-cobalt ring-2 ring-cobalt/25"
                      : "border-ink hover:bg-ink/[0.03]"
              }`}
            >
              {!winner && (
                <span
                  className="absolute inset-y-0 left-0 bg-sand transition-[width] duration-300"
                  style={{ width: `${(t.count / top) * 100}%` }}
                />
              )}
              <span className="relative flex-1">{t.label}</span>
              {mine && !closed && <Check className="animate-pop relative h-4 w-4 text-cobalt" strokeWidth={3} />}
              {winner && <CircleCheck className="relative h-5 w-5 fill-done text-white" />}
              <span className="relative ml-2 w-4 text-right tabular-nums">{t.count}</span>
            </button>
          );
        })}
      </div>
      <footer className="mt-3 flex items-center gap-2 text-xs text-muted">
        <AvatarStack members={voters} />
        <span>
          {voted} of {group.members.length} voted
        </span>
        <span className="ml-auto text-right">
          {closed ? "Poll closed" : card.closesAt ? `closes ${fmtDateTime(card.closesAt)}` : ""}
        </span>
      </footer>
    </>
  );
}

export function WhenBody({ card }: { card: WhenCard }) {
  const { group, me, dispatch } = useGroup();
  const tally = whenTally(card);
  const best = whenBest(card);
  const closed = isClosed(card);
  const answered = Object.keys(card.picks).length;
  const mine = card.picks[me];

  return (
    <>
      {!closed && <p className="mb-2 text-xs text-muted">Tap every time that works for you.</p>}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {tally.map((t) => {
          const picked = mine?.includes(t.id) ?? false;
          const isBest = best?.id === t.id;
          return (
            <button
              key={t.id}
              type="button"
              disabled={closed}
              aria-pressed={picked}
              onClick={() => dispatch({ type: "when.toggle", cardId: card.id, slotId: t.id })}
              className={`flex min-h-[4.25rem] flex-col justify-between rounded-xl border-[1.5px] p-2 text-left transition-colors ${
                picked
                  ? "border-cobalt bg-cobalt/10 ring-2 ring-cobalt/25"
                  : closed && isBest
                    ? "border-done bg-done/15"
                    : "border-ink hover:bg-ink/[0.03]"
              }`}
            >
              <span className="text-sm font-bold leading-tight">{t.label}</span>
              <span className="mt-1.5 flex items-center gap-1">
                <AvatarStack members={group.members.filter((m) => t.voters.includes(m.id))} size="xs" max={4} />
                <span className="ml-auto flex items-center gap-1">
                  {isBest && <span className="rounded bg-highlight px-1 text-[9px] font-bold uppercase tracking-wider">Best</span>}
                  <span className="text-xs tabular-nums text-muted">{t.count}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <footer className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
        <span>
          {answered} of {group.members.length} answered
        </span>
        {!closed && mine === undefined && (
          <button
            type="button"
            className="underline underline-offset-2"
            onClick={() => dispatch({ type: "when.none", cardId: card.id })}
          >
            None work for me
          </button>
        )}
        <span className="ml-auto text-right">
          {closed ? "Closed" : card.closesAt ? `closes ${fmtDateTime(card.closesAt)}` : ""}
        </span>
      </footer>
    </>
  );
}

const WHEEL_COLORS = ["#2b4bee", "#ffffff", "#ffe45c", "#1d1b18", "#dfe3ff"];
const DARK = new Set(["#2b4bee", "#1d1b18"]);

function segmentColor(i: number, n: number): string {
  // Stop the last slice matching the first when the palette wraps.
  if (i === n - 1 && n > 1 && i % WHEEL_COLORS.length === 0) return WHEEL_COLORS[2];
  return WHEEL_COLORS[i % WHEEL_COLORS.length];
}

/** Rotation that puts slice `index` under the pointer at the top. */
function restAngle(index: number, n: number): number {
  const seg = 360 / n;
  return 360 - (index * seg + seg / 2);
}

export function WheelBody({ card }: { card: WheelCard }) {
  const { dispatch } = useGroup();
  const n = card.names.length;
  const seg = 360 / n;
  const resultIndex = card.result ? card.names.indexOf(card.result) : -1;
  const [spin, setSpin] = useState<{ angle: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const angle = spin ? spin.angle : resultIndex >= 0 ? restAngle(resultIndex, n) : 0;
  const spinning = spin !== null && card.result === undefined;

  const start = () => {
    if (spinning || card.result !== undefined) return;
    const index = Math.floor(Math.random() * n);
    setSpin({ angle: 360 * 5 + restAngle(index, n) });
    timer.current = setTimeout(() => {
      dispatch({ type: "wheel.spin", cardId: card.id, result: card.names[index] });
    }, 3700);
  };

  const R = 50;
  const point = (deg: number, r: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return [R + r * Math.cos(rad), R + r * Math.sin(rad)];
  };

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-36 w-36 shrink-0">
        <svg
          viewBox="-2 -2 104 104"
          className="h-full w-full"
          style={{
            transform: `rotate(${angle}deg)`,
            transition: spin ? "transform 3.6s cubic-bezier(0.16, 0.7, 0.18, 1)" : undefined,
          }}
          aria-hidden="true"
        >
          {card.names.map((name, i) => {
            const [x0, y0] = point(i * seg, R);
            const [x1, y1] = point((i + 1) * seg, R);
            const fill = segmentColor(i, n);
            const mid = i * seg + seg / 2;
            const [tx, ty] = point(mid, R * 0.62);
            return (
              <g key={`${name}-${i}`}>
                <path
                  d={`M${R} ${R} L${x0} ${y0} A${R} ${R} 0 ${seg > 180 ? 1 : 0} 1 ${x1} ${y1} Z`}
                  fill={fill}
                  stroke="#1d1b18"
                  strokeWidth="1.5"
                />
                <text
                  x={tx}
                  y={ty}
                  fontSize={n > 8 ? 5 : 6.5}
                  fontWeight="700"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={DARK.has(fill) ? "#fff" : "#1d1b18"}
                  transform={`rotate(${mid - 90} ${tx} ${ty})`}
                >
                  {name.length > 9 ? `${name.slice(0, 8)}…` : name}
                </text>
              </g>
            );
          })}
          <circle cx={R} cy={R} r="5" fill="#fff" stroke="#1d1b18" strokeWidth="1.5" />
        </svg>
        <span
          aria-hidden="true"
          className="absolute left-1/2 top-[-5px] h-0 w-0 -translate-x-1/2 border-x-[7px] border-t-[11px] border-x-transparent border-t-ink"
        />
      </div>
      <div className="min-w-0">
        {card.result !== undefined ? (
          <div className="animate-land">
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted">The wheel says</p>
            <p className="mt-1 break-words font-display text-3xl font-extrabold leading-none">
              <span className="hl">{card.result}</span>
            </p>
          </div>
        ) : (
          <>
            <p className="text-sm text-muted">
              {n} names on the wheel. One tap decides.
            </p>
            <button type="button" onClick={start} disabled={spinning} className="btn btn-primary mt-2">
              <FerrisWheel className={`h-4 w-4 ${spinning ? "animate-spin" : ""}`} />
              {spinning ? "Spinning…" : "Spin it"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
