"use client";

import { Car, Copy, ExternalLink, MapPin } from "lucide-react";
import { useState } from "react";
import { Avatar, AvatarStack } from "@/components/ui/Avatar";
import { currencyOf } from "@/lib/money";
import { cleanUrl } from "@/lib/planner/materialize";
import { chipinTotal, memberById, nameOf } from "@/lib/selectors";
import { newId, useGroup } from "@/lib/store";
import { money } from "@/lib/time";
import type { ChipinCard, LinkCard, Member, PlaceCard, RidesCard } from "@/lib/types";
import { PaySheet } from "./PaySheet";

const NOTE = "mt-2 text-sm text-muted";

export function PlaceBody({ card }: { card: PlaceCard }) {
  const { toast } = useGroup();
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(card.address)}`;

  return (
    <>
      <p className="flex items-start gap-2 rounded-xl border-[1.5px] border-ink bg-sand px-3 py-2.5 text-sm font-semibold">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-cobalt" aria-hidden="true" />
        <span className="min-w-0 break-words">{card.address}</span>
      </p>
      {card.note && <p className={NOTE}>{card.note}</p>}
      <div className="mt-3 flex gap-2">
        <a href={maps} target="_blank" rel="noopener noreferrer" className="btn btn-primary flex-1">
          Open in Maps
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
        <button
          type="button"
          className="btn btn-ghost"
          aria-label="Copy the address"
          onClick={() =>
            navigator.clipboard.writeText(card.address).then(
              () => toast("Address copied."),
              () => toast("Couldn't copy the address."),
            )
          }
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
          Copy
        </button>
      </div>
    </>
  );
}

export function LinkBody({ card }: { card: LinkCard }) {
  // Checked again here: a link is only ever opened if it is a plain web address.
  const url = cleanUrl(card.url);
  const host = url ? new URL(url).hostname.replace(/^www\./, "") : null;

  return (
    <>
      {card.note && <p className="text-sm">{card.note}</p>}
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-3 w-full">
          <span className="min-w-0 truncate">Open {host}</span>
          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
        </a>
      ) : (
        <p className={NOTE}>This link can&apos;t be opened.</p>
      )}
    </>
  );
}

export function RidesBody({ card }: { card: RidesCard }) {
  const { group, me, dispatch } = useGroup();
  const [offering, setOffering] = useState(false);
  const driving = card.rides.some((r) => r.driver === me);
  const seatsLeft = card.rides.reduce((n, r) => n + Math.max(0, r.seats - r.riders.length), 0);
  const people = (ids: string[]) => ids.flatMap((id) => memberById(group.members, id) ?? []) as Member[];

  return (
    <>
      {card.rides.length > 0 && (
        <ul className="divide-y divide-dashed divide-ink/30 rounded-xl border-[1.5px] border-ink">
          {card.rides.map((ride) => {
            const driver = memberById(group.members, ride.driver);
            const riders = people(ride.riders);
            const left = Math.max(0, ride.seats - ride.riders.length);
            const mine = ride.driver === me;
            const riding = ride.riders.includes(me);
            return (
              <li key={ride.id} className="flex min-h-14 items-center gap-2.5 px-3 py-2">
                {driver && <Avatar member={driver} size="lg" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {nameOf(group.members, ride.driver, me)} {mine ? "are" : "is"} driving
                    {ride.from && <span className="font-normal text-muted"> · from {ride.from}</span>}
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-muted">
                    {riders.length > 0 && <AvatarStack members={riders} size="xs" />}
                    {left === 0 ? "Full" : `${left} ${left === 1 ? "seat" : "seats"} left`}
                  </p>
                </div>
                {mine ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost shrink-0"
                    onClick={() => dispatch({ type: "rides.cancel", cardId: card.id, rideId: ride.id })}
                  >
                    Cancel
                  </button>
                ) : riding ? (
                  <button
                    type="button"
                    className="btn btn-sm shrink-0 border-done bg-done/15"
                    aria-pressed="true"
                    onClick={() => dispatch({ type: "rides.join", cardId: card.id, rideId: ride.id })}
                  >
                    You&apos;re in
                  </button>
                ) : (
                  left > 0 &&
                  !driving && (
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost shrink-0"
                      onClick={() => dispatch({ type: "rides.join", cardId: card.id, rideId: ride.id })}
                    >
                      Take a seat
                    </button>
                  )
                )}
              </li>
            );
          })}
        </ul>
      )}

      {offering ? (
        <form
          className="mt-2.5 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            dispatch({
              type: "rides.offer",
              cardId: card.id,
              rideId: newId(),
              seats: Number(data.get("seats")) || 3,
              from: String(data.get("from") ?? "").trim() || undefined,
            });
            setOffering(false);
          }}
        >
          <div className="flex gap-2">
            <label className="shrink-0">
              <span className="sr-only">Seats for other people</span>
              <select name="seats" defaultValue="3" className="field !w-28">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "seat" : "seats"}
                  </option>
                ))}
              </select>
            </label>
            <input name="from" className="field" placeholder="Leaving from (optional)" maxLength={60} autoFocus />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary flex-1">
              Offer the ride
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setOffering(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        !driving && (
          <button type="button" className="btn btn-ghost mt-2.5 w-full" onClick={() => setOffering(true)}>
            <Car className="h-4 w-4" aria-hidden="true" />I can drive
          </button>
        )
      )}

      <p className="mt-2 text-xs text-muted">
        {card.rides.length === 0
          ? "No cars yet. If you're driving, say so."
          : seatsLeft === 0
            ? "Every seat is taken."
            : `${seatsLeft} ${seatsLeft === 1 ? "seat" : "seats"} open`}
      </p>
    </>
  );
}


export function ChipinBody({ card }: { card: ChipinCard }) {
  const { group, me, dispatch } = useGroup();
  const [custom, setCustom] = useState(false);
  const [paying, setPaying] = useState(false);
  const currency = currencyOf(group.currency);
  const collector = memberById(group.members, card.createdBy);
  const total = chipinTotal(card);
  const mine = card.pledges[me];
  const share = Math.min(100, Math.round((total / Math.max(1, card.goalCents)) * 100));
  const givers = group.members.filter((m) => card.pledges[m.id] !== undefined);
  const pledge = (cents: number) => dispatch({ type: "chipin.pledge", cardId: card.id, cents });

  return (
    <>
      <div className="rounded-xl border-[1.5px] border-ink bg-sand px-3 py-2">
        <div className="flex items-end justify-between gap-2">
          <p className="font-display text-3xl font-extrabold leading-none tabular-nums">{money(total, currency.code)}</p>
          <p className="text-xs text-muted">of {money(card.goalCents, currency.code)}</p>
        </div>
        <div
          className="mt-2 h-2.5 overflow-hidden rounded-full border-[1.5px] border-ink bg-white"
          role="progressbar"
          aria-label="Collected so far"
          aria-valuenow={share}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`h-full transition-[width] duration-300 ${total >= card.goalCents ? "bg-done" : "bg-cobalt"}`}
            style={{ width: `${share}%` }}
          />
        </div>
      </div>

      {givers.length > 0 && (
        <p className="mt-2.5 flex items-center gap-2 text-xs text-muted">
          <AvatarStack members={givers} />
          <span className="truncate">{givers.map((m) => `${nameOf(group.members, m.id, me)} ${money(card.pledges[m.id], currency.code)}`).join(" · ")}</span>
        </p>
      )}

      {mine !== undefined ? (
        <div className="mt-3 flex items-center gap-2">
          <p className="min-w-0 flex-1 text-sm font-semibold">You&apos;re in for {money(mine, currency.code)}</p>
          {currency.code === "INR" && collector && collector.id !== me && (
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setPaying(true)}>
              Pay {collector.short}
            </button>
          )}
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => pledge(0)}>
            Take it back
          </button>
        </div>
      ) : custom ? (
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const raw = String(new FormData(e.currentTarget).get("amount") ?? "");
            const amount = Number(raw.replace(/[^0-9.]/g, ""));
            if (!Number.isFinite(amount) || amount <= 0) return;
            pledge(Math.round(amount * 100));
            setCustom(false);
          }}
        >
          <input name="amount" className="field" placeholder={`${currency.symbol}0`} inputMode="decimal" aria-label="Your amount" autoFocus required />
          <button type="submit" className="btn btn-primary shrink-0">
            Chip in
          </button>
        </form>
      ) : (
        <div className="mt-3 grid grid-cols-4 gap-2">
          {currency.quick.map((amount) => (
            <button
              key={amount}
              type="button"
              className="rounded-xl border-[1.5px] border-ink px-1 py-2 text-sm font-semibold transition-colors hover:bg-highlight"
              onClick={() => pledge(amount * 100)}
            >
              {currency.symbol}
              {amount}
            </button>
          ))}
          <button
            type="button"
            className="rounded-xl border-[1.5px] border-ink px-1 py-2 text-sm font-semibold transition-colors hover:bg-ink/[0.03]"
            onClick={() => setCustom(true)}
          >
            Other
          </button>
        </div>
      )}
      {paying && collector && mine !== undefined && (
        <PaySheet to={collector} cents={mine} note={card.title} onClose={() => setPaying(false)} />
      )}
    </>
  );
}
