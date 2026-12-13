"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { CardView } from "@/components/cards/CardView";
import { cardAt, columnsFor, flow, moveBefore, type Box } from "@/lib/grid";
import { useGroup } from "@/lib/store";
import type { Card } from "@/lib/types";

/** A drag only starts on the card itself, never on something you can press or type in. */
const INTERACTIVE = 'button, a, input, textarea, select, label, [role="slider"], [contenteditable="true"]';
/** Movement, in pixels, before a press becomes a drag. */
const DRAG_THRESHOLD = 5;
/** After cards swap places they are still sliding, so the next swap waits this long. */
const SETTLE_MS = 220;
/** How close to the top or bottom of the window the pointer has to be to scroll the page. */
const EDGE = 90;

interface Press {
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  /** Where inside the card it was grabbed. */
  grabX: number;
  grabY: number;
  moved: boolean;
}

const Tile = memo(function Tile({
  card,
  box,
  measured,
  dragging,
  sliding,
  fresh,
  watch,
  onOpen,
  onEdit,
  onShare,
  onStyle,
  onDown,
  onMove,
  onUp,
}: {
  card: Card;
  box: Box;
  measured: boolean;
  dragging: boolean;
  sliding: boolean;
  fresh: boolean;
  watch: (el: HTMLDivElement | null) => (() => void) | undefined;
  onOpen: (id: string) => void;
  onEdit: (id: string) => void;
  onShare: (id: string) => void;
  onStyle: (id: string) => void;
  onDown: (e: PointerEvent<HTMLDivElement>, id: string) => void;
  onMove: (e: PointerEvent<HTMLDivElement>) => void;
  onUp: (e: PointerEvent<HTMLDivElement>) => void;
}) {
  return (
    <div
      ref={watch}
      data-id={card.id}
      onPointerDown={(e) => onDown(e, card.id)}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      className={`absolute left-0 top-0 ${measured ? "" : "invisible"} ${
        dragging ? "z-30 cursor-grabbing" : sliding ? "transition-transform duration-200 ease-out motion-reduce:transition-none" : ""
      } ${fresh ? "animate-pulse-ring rounded-2xl" : ""}`}
      style={{
        width: box.w,
        transform: `translate3d(${box.x}px, ${box.y}px, 0)${dragging ? " rotate(1.2deg) scale(1.02)" : ""}`,
      }}
    >
      <CardView
        card={card}
        onOpen={() => onOpen(card.id)}
        onEdit={() => onEdit(card.id)}
        onShare={() => onShare(card.id)}
        onStyle={() => onStyle(card.id)}
        pin={false}
      />
    </div>
  );
});

/**
 * The board. Cards flow into as many columns as the screen has room for, in
 * an order the whole group shares. Drag a card onto another to change the
 * order. Nothing is ever placed off to the side, so there is no sideways
 * scrolling on any screen.
 */
export function Grid({
  onOpen,
  onEdit,
  onShare,
  onStyle,
}: {
  onOpen: (id: string) => void;
  onEdit: (id: string) => void;
  onShare: (id: string) => void;
  onStyle: (id: string) => void;
}) {
  const { group, me, dispatch } = useGroup();
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [heights, setHeights] = useState<ReadonlyMap<string, number>>(new Map());
  /** Where the dragged card is, in the frame's own coordinates. */
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  /** The order while dragging, before it is saved. */
  const [preview, setPreview] = useState<Card[] | null>(null);
  const [sliding, setSliding] = useState(false);
  const [fresh, setFresh] = useState<string[]>([]);

  const cards = preview ?? group.cards;
  const columns = columnsFor(width);
  const layout = useMemo(
    () => flow(cards.map((c) => ({ id: c.id, height: heights.get(c.id) ?? 0 })), columns, width),
    [cards, heights, columns, width],
  );

  const live = useRef({
    press: null as Press | null,
    cards: group.cards,
    preview,
    boxes: layout.boxes,
    dispatch,
    lastTarget: null as string | null,
    swappedAt: 0,
  });
  useEffect(() => {
    live.current.cards = group.cards;
    live.current.preview = preview;
    live.current.boxes = layout.boxes;
    live.current.dispatch = dispatch;
  });

  // The frame's width decides how many columns there are.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    // Read it once straight away, so the first cards don't wait for the observer.
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Every card reports its own height, which changes with the column width and with what's on it.
  const sizes = useRef<ResizeObserver | null>(null);
  const watch = useCallback((el: HTMLDivElement | null) => {
    if (!el) return undefined;
    sizes.current ??= new ResizeObserver((entries) => {
      setHeights((before) => {
        let next: Map<string, number> | null = null;
        for (const entry of entries) {
          const target = entry.target as HTMLElement;
          const id = target.dataset.id;
          const height = target.offsetHeight;
          if (!id || height === 0 || before.get(id) === height) continue;
          next ??= new Map(before);
          next.set(id, height);
        }
        return next ?? before;
      });
    });
    sizes.current.observe(el);
    return () => sizes.current?.unobserve(el);
  }, []);
  useEffect(() => () => sizes.current?.disconnect(), []);

  // Cards slide to new places, but not on the first layout, when they would all fly in from a corner.
  const allMeasured = width > 0 && group.cards.every((c) => heights.has(c.id));
  useEffect(() => {
    if (!allMeasured || sliding) return;
    const timer = setTimeout(() => setSliding(true), 60);
    return () => clearTimeout(timer);
  }, [allMeasured, sliding]);

  // New cards arrive at the front. Point them out, and bring your own into view.
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    const before = known.current;
    known.current = new Set(group.cards.map((c) => c.id));
    if (!before) return;
    const added = group.cards.filter((c) => !before.has(c.id));
    if (added.length === 0) return;
    const show = setTimeout(() => {
      setFresh(added.map((c) => c.id));
      if (added.some((c) => c.createdBy === me)) window.scrollTo({ top: 0, behavior: "smooth" });
    }, 0);
    const clear = setTimeout(() => setFresh([]), 2800);
    return () => {
      clearTimeout(show);
      clearTimeout(clear);
    };
  }, [group.cards, me]);

  const onDown = useCallback((e: PointerEvent<HTMLDivElement>, id: string) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest(INTERACTIVE)) return;
    // A finger scrolls the page, except on the card's top strip.
    if (e.pointerType === "touch" && !target.closest("[data-drag-handle]")) return;
    const el = frame.current;
    const box = live.current.boxes.get(id);
    if (!el || !box) return;
    const rect = el.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    live.current.press = {
      id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      grabX: e.clientX - rect.left - box.x,
      grabY: e.clientY - rect.top - box.y,
      moved: false,
    };
  }, []);

  const onMove = useCallback((e: PointerEvent<HTMLDivElement>) => {
    const state = live.current;
    const press = state.press;
    const el = frame.current;
    if (!press || press.pointerId !== e.pointerId || !el) return;
    if (!press.moved) {
      if (Math.hypot(e.clientX - press.startX, e.clientY - press.startY) < DRAG_THRESHOLD) return;
      press.moved = true;
      window.getSelection()?.removeAllRanges();
    }

    // Near the top or bottom of the window, the page scrolls so a card can be carried further.
    if (e.clientY < EDGE) window.scrollBy(0, -14);
    else if (e.clientY > window.innerHeight - EDGE) window.scrollBy(0, 14);

    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setDrag({ id: press.id, x: x - press.grabX, y: y - press.grabY });

    // Carrying a card over another one takes that one's place.
    const over = cardAt(state.boxes, x, y, press.id);
    if (!over) {
      state.lastTarget = null;
      return;
    }
    const now = performance.now();
    if (over === state.lastTarget || now - state.swappedAt < SETTLE_MS) return;
    const order = state.preview ?? state.cards;
    const from = order.findIndex((c) => c.id === press.id);
    const to = order.findIndex((c) => c.id === over);
    if (from < 0 || to < 0) return;
    // Going forward lands after the card, going back lands before it.
    const beforeId = from < to ? (order[to + 1]?.id ?? null) : over;
    const next = moveBefore(order, press.id, beforeId);
    state.lastTarget = over;
    state.swappedAt = now;
    if (next !== order) {
      state.preview = next;
      setPreview(next);
    }
  }, []);

  const onUp = useCallback((e: PointerEvent<HTMLDivElement>) => {
    const state = live.current;
    const press = state.press;
    if (!press || press.pointerId !== e.pointerId) return;
    state.press = null;
    state.lastTarget = null;
    const order = state.preview;
    if (press.moved && order) {
      const at = order.findIndex((c) => c.id === press.id);
      const beforeId = order[at + 1]?.id ?? null;
      state.dispatch({ type: "card.move", cardId: press.id, beforeId });
    }
    state.preview = null;
    setPreview(null);
    setDrag(null);
  }, []);

  return (
    <div
      ref={frame}
      className={`drag-surface relative ${drag ? "select-none" : ""}`}
      style={{ height: layout.height || undefined }}
    >
      {width > 0 &&
        cards.map((card) => {
          const slot = layout.boxes.get(card.id);
          if (!slot) return null;
          const dragging = drag?.id === card.id;
          return (
            <Tile
              key={card.id}
              card={card}
              box={dragging ? { ...slot, x: drag.x, y: drag.y } : slot}
              measured={heights.has(card.id)}
              dragging={dragging}
              sliding={sliding}
              fresh={fresh.includes(card.id)}
              watch={watch}
              onOpen={onOpen}
              onEdit={onEdit}
              onShare={onShare}
              onStyle={onStyle}
              onDown={onDown}
              onMove={onMove}
              onUp={onUp}
            />
          );
        })}
    </div>
  );
}
