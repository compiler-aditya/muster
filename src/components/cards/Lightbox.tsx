"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";

export interface LightboxPhoto {
  id: string;
  src: string;
  caption?: string;
  /** Who added it, already as a name. */
  by?: string;
}

const ROUND =
  "grid h-11 w-11 place-items-center rounded-full border-[1.5px] border-white/70 bg-ink/60 text-white transition-colors duration-150 hover:bg-white hover:text-ink";

/**
 * One photo, as large as the screen allows. Arrow keys, the side buttons or a
 * swipe move between photos. Escape, the cross or a tap on the dark part closes it.
 */
export function Lightbox({
  photos,
  start,
  onClose,
}: {
  photos: LightboxPhoto[];
  start: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(start);
  const closer = useRef<HTMLButtonElement>(null);
  const swipe = useRef<number | null>(null);
  const many = photos.length > 1;
  // A photo can be removed by someone else while this is open.
  const at = Math.min(index, photos.length - 1);
  const photo = photos[at];

  useEffect(() => {
    const step = (by: number) => setIndex((i) => (Math.min(i, photos.length - 1) + by + photos.length) % photos.length);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closer.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose, photos.length]);

  if (!photo) return null;
  const go = (by: number) => setIndex((at + by + photos.length) % photos.length);

  // Presses here must not reach the card underneath, or the board starts a drag.
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  const down = (e: PointerEvent) => {
    e.stopPropagation();
    swipe.current = e.clientX;
  };
  const up = (e: PointerEvent) => {
    e.stopPropagation();
    const from = swipe.current;
    swipe.current = null;
    if (from === null || !many) return;
    const moved = e.clientX - from;
    if (Math.abs(moved) > 60) go(moved < 0 ? 1 : -1);
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={many ? `Photo ${at + 1} of ${photos.length}` : "Photo"}
      className="animate-fade fixed inset-0 z-[60] flex flex-col bg-ink/95 text-white"
      onPointerDown={down}
      onPointerUp={up}
      onPointerMove={stop}
    >
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 h-full w-full cursor-default" tabIndex={-1} />
      <div className="relative flex items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <span className="text-sm font-semibold tabular-nums text-white/80">{many ? `${at + 1} / ${photos.length}` : ""}</span>
        <button ref={closer} type="button" aria-label="Close" onClick={onClose} className={ROUND}>
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="pointer-events-none relative flex min-h-0 flex-1 items-center justify-center gap-3 px-3 py-3 sm:px-6">
        {many && (
          <button type="button" aria-label="Previous photo" onClick={() => go(-1)} className={`${ROUND} pointer-events-auto hidden shrink-0 sm:grid`}>
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
        {/* eslint-disable-next-line @next/next/no-img-element -- local data URLs and SVGs */}
        <img
          key={photo.id}
          src={photo.src}
          alt={photo.caption ?? "Photo"}
          draggable={false}
          className="animate-fade pointer-events-auto max-h-full min-h-0 max-w-full min-w-0 select-none border-[6px] border-white bg-white object-contain shadow-[6px_6px_0_rgba(0,0,0,0.45)]"
        />
        {many && (
          <button type="button" aria-label="Next photo" onClick={() => go(1)} className={`${ROUND} pointer-events-auto hidden shrink-0 sm:grid`}>
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="relative px-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center" aria-live="polite">
        {photo.caption && <p className="font-display text-lg italic">{photo.caption}</p>}
        {photo.by && <p className="text-sm text-white/70">Added by {photo.by}</p>}
        {many && (
          <div className="mt-3 flex justify-center gap-3 sm:hidden">
            <button type="button" aria-label="Previous photo" onClick={() => go(-1)} className={ROUND}>
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button type="button" aria-label="Next photo" onClick={() => go(1)} className={ROUND}>
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
