"use client";

import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

const PANEL = {
  side: "md:animate-sheet-left md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[440px] md:rounded-none md:border-l-[1.5px] md:border-t-0",
  center:
    "md:animate-fade md:relative md:inset-auto md:max-h-full md:w-full md:max-w-[620px] md:rounded-2xl md:border-[1.5px] md:shadow-hard-lg",
};

/**
 * A panel that slides up from the bottom on phones. On wider screens it
 * comes in from the right, or with `variant="center"` sits in the middle of
 * the screen for looking at one thing up close.
 *
 * It is drawn at the top of the page, outside whatever opened it. A sheet
 * opened from inside a card would otherwise be trapped in the card's own box,
 * because the board moves cards with CSS transforms.
 */
export function Sheet({
  title,
  onClose,
  children,
  footer,
  variant = "side",
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  variant?: "side" | "center";
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  // Presses inside the sheet must not reach the card that opened it, or the
  // board would think the card is being picked up and dragged.
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

  return createPortal(
    <div
      className={`fixed inset-0 z-50 ${variant === "center" ? "md:flex md:items-center md:justify-center md:p-6" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onPointerDown={stop}
      onPointerMove={stop}
      onPointerUp={stop}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="animate-fade absolute inset-0 h-full w-full cursor-default bg-ink/40"
      />
      <div className={`animate-sheet-up absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-2xl border-t-[1.5px] border-ink bg-paper ${PANEL[variant]}`}>
        <div className="flex items-center justify-between px-4 pb-2 pt-4 md:px-5 md:pt-5">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 rounded-lg p-2 hover:bg-ink/[0.06]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 md:px-5">{children}</div>
        {footer && (
          <div className="border-t-[1.5px] border-ink bg-paper px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:px-5">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
