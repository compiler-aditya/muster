"use client";

import { Camera, Check, Eye, Flame, Lock } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { Avatar, AvatarStack } from "@/components/ui/Avatar";
import { PHOTOS_PER_ACTION } from "@/lib/live/wire";
import { checkinCount, checkinDays, checkinLeader, memberById } from "@/lib/selectors";
import { newId, useGroup } from "@/lib/store";
import { dayKey } from "@/lib/time";
import type { CheckinCard, NoteCard, PhotosCard, QuestionCard } from "@/lib/types";
import { Lightbox } from "./Lightbox";

export function NoteBody({ card }: { card: NoteCard }) {
  const { group, me, dispatch } = useGroup();
  const seen = group.members.filter((m) => card.seenBy.includes(m.id));
  const mine = card.seenBy.includes(me);

  return (
    <>
      <p className="rounded-xl border-[1.5px] border-ink bg-highlight px-3 py-2.5 font-display text-lg font-bold leading-snug shadow-hard-sm">
        {card.body}
      </p>
      <footer className="mt-3 flex items-center gap-2 text-xs text-muted">
        <Eye className="h-4 w-4" />
        <AvatarStack members={seen} />
        <span>
          {seen.length} of {group.members.length} saw it
        </span>
        <span className="ml-auto">
          {mine ? (
            <span className="inline-flex items-center gap-1 font-semibold text-done">
              <Check className="h-4 w-4" strokeWidth={3} />
              Seen
            </span>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => dispatch({ type: "note.ack", cardId: card.id })}
            >
              Got it
            </button>
          )}
        </span>
      </footer>
    </>
  );
}

export function QuestionBody({ card }: { card: QuestionCard }) {
  const { group, me, dispatch } = useGroup();
  const [text, setText] = useState("");
  const mine = card.answers[me];
  const others = Object.keys(card.answers).filter((id) => id !== me).length;

  if (mine === undefined) {
    return (
      <>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            dispatch({ type: "question.answer", cardId: card.id, text });
            setText("");
          }}
        >
          <input
            className="field"
            placeholder="Your answer"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={280}
            aria-label="Your answer"
          />
          <button type="submit" className="btn btn-primary shrink-0" disabled={!text.trim()}>
            Share
          </button>
        </form>
        <p className="mt-2 flex items-center gap-2 rounded-xl border-[1.5px] border-dashed border-ink/40 px-3 py-2 text-xs text-muted">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          {others === 0
            ? "Be the first to answer."
            : `Answer to see what ${others} ${others === 1 ? "person" : "people"} said.`}
        </p>
      </>
    );
  }

  return (
    <ul className="space-y-2">
      {group.members
        .filter((m) => card.answers[m.id] !== undefined)
        .map((m) => (
          <li key={m.id} className="flex gap-2 text-sm">
            <span className="mt-0.5">
              <Avatar member={m} />
            </span>
            <p>
              <b>{m.id === me ? "You" : m.short}</b>{" "}
              <span className={m.id === me ? "" : "text-ink/85"}>{card.answers[m.id]}</span>
            </p>
          </li>
        ))}
    </ul>
  );
}

export function CheckinBody({ card }: { card: CheckinCard }) {
  const { group, me, now, dispatch } = useGroup();
  const days = checkinDays(card);
  const today = dayKey(now);
  const leader = checkinLeader(card, group.members);
  const inRange = days.includes(today);
  const checkedToday = (card.checks[me] ?? []).includes(today);

  return (
    <>
      <div className="space-y-1.5">
        {group.members.map((m) => {
          const mine = new Set(card.checks[m.id] ?? []);
          return (
            <div key={m.id} className="flex items-center gap-2">
              <Avatar member={m} />
              <span className={`w-12 shrink-0 truncate text-xs ${m.id === me ? "font-bold" : "text-muted"}`}>
                {m.id === me ? "You" : m.short}
              </span>
              <span className="flex min-w-0 flex-1 gap-1">
                {days.map((d) => (
                  <span
                    key={d}
                    title={d}
                    className={`h-3.5 min-w-0 flex-1 rounded-[4px] border ${
                      mine.has(d)
                        ? "border-ink bg-cobalt"
                        : d === today
                          ? "border-dashed border-ink/60"
                          : "border-ink/20"
                    }`}
                  />
                ))}
              </span>
              <span className="w-4 text-right text-xs font-bold tabular-nums">{checkinCount(card, m.id)}</span>
            </div>
          );
        })}
      </div>
      <footer className="mt-3 flex items-center gap-2 text-xs text-muted">
        <Flame className="h-4 w-4 shrink-0 text-[#e4572e]" />
        <span className="min-w-0 flex-1">
          {!leader
            ? "Nobody has checked in yet"
            : leader.tied
              ? `Tied at ${leader.count}`
              : `${leader.member.id === me ? "You lead" : `${leader.member.short} leads`} with ${leader.count}`}
        </span>
        {inRange &&
          (checkedToday ? (
            <span className="inline-flex items-center gap-1 font-semibold text-done">
              <Check className="h-4 w-4" strokeWidth={3} />
              Checked in
            </span>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => dispatch({ type: "checkin.mark", cardId: card.id, day: today })}
            >
              Check in today
            </button>
          ))}
      </footer>
    </>
  );
}

const TILTS = ["-1.5deg", "1deg", "-0.5deg", "1.5deg", "-1deg", "0.5deg"];

/** Shrink a photo in the browser so it's small enough to keep locally. */
async function shrink(file: File, max = 720): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.72);
}

export function PhotosBody({ card }: { card: PhotosCard }) {
  const { dispatch, toast, group } = useGroup();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  const closeViewer = useCallback(() => setViewing(null), []);
  const people = new Set(card.photos.map((p) => p.by)).size;

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const picked = Array.from(files)
        .filter((f) => f.type.startsWith("image/"))
        .slice(0, 6);
      const photos = [];
      for (const file of picked) photos.push({ id: newId(), src: await shrink(file) });
      // A few at a time, so no single message to a shared group gets too big.
      for (let i = 0; i < photos.length; i += PHOTOS_PER_ACTION) {
        dispatch({ type: "photos.add", cardId: card.id, photos: photos.slice(i, i + PHOTOS_PER_ACTION) });
      }
    } catch {
      toast("That photo couldn't be read. Try a JPG or PNG.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <>
      {card.prompt && <p className="-mt-1 mb-3 text-sm text-muted">{card.prompt}</p>}
      {card.photos.length > 0 && (
        <div className="grid grid-cols-3 gap-2.5">
          {card.photos.map((photo, i) => (
            <figure
              key={photo.id}
              className="relative border-[1.5px] border-ink bg-white p-1 shadow-hard-sm"
              style={{ transform: `rotate(${TILTS[i % TILTS.length]})` }}
              title={memberById(group.members, photo.by)?.name}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- local data URLs and SVGs */}
              <img src={photo.src} alt={photo.caption ?? "Photo"} className="aspect-square w-full object-cover" />
              <figcaption className="truncate px-0.5 pt-0.5 font-display text-[10px] italic leading-4">
                {photo.caption ?? " "}
              </figcaption>
              {/* The whole print is the button, laid over it so the photo keeps its own size. */}
              <button
                type="button"
                className="absolute inset-0 cursor-zoom-in"
                aria-label={`Open ${photo.caption ? `"${photo.caption}"` : `photo ${i + 1}`} full screen`}
                onClick={() => setViewing(i)}
              />
            </figure>
          ))}
        </div>
      )}
      <footer className="mt-3 flex items-center gap-2 text-xs text-muted">
        <span className="flex-1">
          {card.photos.length === 0
            ? "No photos yet."
            : `${card.photos.length} ${card.photos.length === 1 ? "photo" : "photos"} from ${people} ${people === 1 ? "person" : "people"}`}
        </span>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => input.current?.click()}>
          <Camera className="h-4 w-4" />
          {busy ? "Adding…" : "Add photos"}
        </button>
        <input
          ref={input}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => void onFiles(e.target.files)}
        />
      </footer>
      {viewing !== null && card.photos.length > 0 && (
        <Lightbox
          photos={card.photos.map((p) => ({ id: p.id, src: p.src, caption: p.caption, by: memberById(group.members, p.by)?.name }))}
          start={viewing}
          onClose={closeViewer}
        />
      )}
    </>
  );
}
