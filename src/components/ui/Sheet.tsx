"use client";

import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";

/**
 * A panel that slides up from the bottom on phones and in from the right on
 * wider screens.
 */
export function Sheet({
  title,
  onClose,
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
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

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="animate-fade absolute inset-0 h-full w-full cursor-default bg-ink/40"
      />
      <div className="animate-sheet-up md:animate-sheet-left absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-2xl border-t-[1.5px] border-ink bg-paper md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[440px] md:rounded-none md:border-l-[1.5px] md:border-t-0">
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
    </div>
  );
}
