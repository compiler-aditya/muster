/**
 * The board's layout. Cards have an order (shared by the group), not a fixed
 * spot, and this turns that order into positions for whatever width the
 * screen is. A wide monitor gets more columns, a laptop fewer, a phone one,
 * and nothing ever needs sideways scrolling.
 */

export const GAP = 20;
/** A card is never narrower than this, so its buttons stay usable. */
export const MIN_CARD = 300;
export const MAX_COLUMNS = 6;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How many columns fit in `width` pixels. */
export function columnsFor(width: number): number {
  const fit = Math.floor((width + GAP) / (MIN_CARD + GAP));
  return Math.min(MAX_COLUMNS, Math.max(1, fit));
}

/** Columns share the width evenly, so cards grow and shrink with the screen. */
export function columnWidth(width: number, columns: number): number {
  return Math.max(0, Math.floor((width - GAP * (columns - 1)) / columns));
}

/**
 * Place cards in order, each into the shortest column so far (the leftmost on
 * a tie). Reading left to right, top to bottom, follows the group's order.
 */
export function flow(
  items: { id: string; height: number }[],
  columns: number,
  width: number,
): { boxes: Map<string, Box>; height: number } {
  const count = Math.max(1, columns);
  const w = columnWidth(width, count);
  const bottoms = Array.from({ length: count }, () => 0);
  const boxes = new Map<string, Box>();
  for (const item of items) {
    let col = 0;
    for (let i = 1; i < count; i++) if (bottoms[i] < bottoms[col]) col = i;
    boxes.set(item.id, { x: col * (w + GAP), y: bottoms[col], w, h: item.height });
    bottoms[col] += item.height + GAP;
  }
  return { boxes, height: Math.max(0, Math.max(...bottoms) - GAP) };
}

/** Move `id` so it sits just before `beforeId`, or at the end when that is null or gone. */
export function moveBefore<T extends { id: string }>(list: T[], id: string, beforeId: string | null): T[] {
  const item = list.find((x) => x.id === id);
  if (!item || id === beforeId) return list;
  const rest = list.filter((x) => x.id !== id);
  const found = beforeId === null ? -1 : rest.findIndex((x) => x.id === beforeId);
  const at = found < 0 ? rest.length : found;
  const next = [...rest.slice(0, at), item, ...rest.slice(at)];
  return next.every((x, i) => x === list[i]) ? list : next;
}

/** The card under a point, ignoring `skip` (the one being dragged). */
export function cardAt(boxes: Map<string, Box>, x: number, y: number, skip?: string): string | null {
  for (const [id, box] of boxes) {
    if (id === skip) continue;
    if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) return id;
  }
  return null;
}
