"use client";

import { MoreHorizontal, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";

export interface MenuItem {
  id: string;
  label: string;
  icon: LucideIcon;
  run: () => void;
  /** Red, for removing things. */
  danger?: boolean;
  /** Ask once more before running: the label changes to this and waits for a second press. */
  confirm?: string;
}

/**
 * The "more" button on a card and the small menu it opens. Always visible, so
 * nothing depends on pointing at the card first. The menu is drawn at the top
 * of the page, because the board moves cards with transforms, which would
 * otherwise trap it inside the card.
 */
export function CardMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ top?: number; bottom?: number; right: number } | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const open = at !== null;

  const close = useCallback((refocus = false) => {
    setAt(null);
    setConfirming(null);
    if (refocus) button.current?.focus();
  }, []);

  const toggle = () => {
    if (open) return close();
    const rect = button.current!.getBoundingClientRect();
    const right = Math.max(8, window.innerWidth - rect.right);
    // Open downwards unless the button is near the bottom of the window.
    const roomBelow = window.innerHeight - rect.bottom;
    const need = items.length * 42 + 16;
    setAt(roomBelow < need && rect.top > roomBelow ? { bottom: window.innerHeight - rect.top + 6, right } : { top: rect.bottom + 6, right });
  };

  useLayoutEffect(() => {
    if (open) menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (menu.current?.contains(target) || button.current?.contains(target)) return;
      close();
    };
    const away = () => close();
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("scroll", away, { passive: true });
    window.addEventListener("resize", away);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("scroll", away);
      window.removeEventListener("resize", away);
    };
  }, [open, close]);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const all = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const here = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    } else if (e.key === "Tab") {
      close();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      all[(here + step + all.length) % all.length]?.focus();
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      all[e.key === "Home" ? 0 : all.length - 1]?.focus();
    }
  };

  // Presses inside the menu must not reach the card underneath, or the board starts a drag.
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
        className={`grid h-8 w-8 place-items-center rounded-lg text-ink/70 transition-colors duration-150 hover:bg-ink/10 hover:text-ink ${open ? "bg-ink/10 text-ink" : ""}`}
      >
        <MoreHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
      </button>
      {at &&
        createPortal(
          <div
            ref={menu}
            role="menu"
            aria-label={label}
            onKeyDown={onKey}
            onPointerDown={stop}
            onPointerMove={stop}
            onPointerUp={stop}
            className="animate-fade fixed z-40 min-w-52 rounded-xl border-[1.5px] border-ink bg-white p-1 shadow-hard"
            style={at}
          >
            {items.map((item) => {
              const Icon = item.icon;
              const asking = confirming === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    if (item.confirm && !asking) return setConfirming(item.id);
                    close();
                    item.run();
                  }}
                  className={`flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-semibold hover:bg-ink/[0.07] focus-visible:bg-ink/[0.07] ${
                    item.danger ? "text-danger" : ""
                  } ${asking ? "bg-blush" : ""}`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {asking ? item.confirm : item.label}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
