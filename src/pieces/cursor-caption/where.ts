/**
 * Where the tag stands for a pointer. Pure: the module draws from these, and the tests sweep them over a whole screen.
 * All numbers are CSS pixels, from the pointer's hot spot.
 */

/** The box of the system's usual cursor. A larger one is asked for as a size in px, and everything that keeps clear grows with it. */
export const CURSOR = 32;

export const GEO = {
  /** To the right of the pointer: the arrow is drawn there (13 x 19 at the usual size). */
  nearRight: 20,
  /** To the left: only a pointing hand reaches there (6 px). */
  nearLeft: 12,
  /** The tag's top, below the hot spot, so it sits level with the arrow. */
  drop: 2,
  /** Room kept to the edge of the screen, or of the box it keeps to. */
  edge: 8,
  /** It goes back to the right only when there is this much more room than it needs. */
  turnBack: 24,
  slice: 4,
  tall: 26,
  /** The narrowest plate that is drawn: below it, only the slice. */
  least: 16,
} as const;

/** What the pointer itself covers: the arrow and the pointing hand together, plus 2 px. At the usual cursor size. */
export const CLEAR = { left: -8, right: 14, top: -2, bottom: 24 } as const;

/** How far the lead may keep the tag ahead of a pointer that moves towards it. */
export const LEAD_MAX = 48;

export type Side = "right" | "left";
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** 1 at the usual cursor size, 2 at 64 px. A size that is no number, or smaller than the usual, counts as the usual. */
export const scaleOf = (cursor: number): number => (Number.isFinite(cursor) ? Math.min(8, Math.max(1, cursor / CURSOR)) : 1);

/** The box the pointer covers, at that cursor size: where the tag must never be. */
export function covered(px: number, py: number, cursor = CURSOR): Box {
  const s = scaleOf(cursor);
  return { left: px + CLEAR.left * s, right: px + CLEAR.right * s, top: py + CLEAR.top, bottom: py + CLEAR.bottom * s };
}

export const meets = (a: Box, b: Box): boolean => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
export const boxOf = ({ x, y, w, h }: Rect): Box => ({ left: x, top: y, right: x + w, bottom: y + h });

const roomRight = (px: number, box: Box, s: number): number => box.right - GEO.edge - (px + GEO.nearRight * s);
const roomLeft = (px: number, box: Box, s: number): number => px - GEO.nearLeft * s - (box.left + GEO.edge);

/**
 * The side the tag stands on, for a total width. It stays where it is while it fits, and goes back to the right only with
 * `turnBack` to spare, so it does not flap. "none": it fits on neither, and then there is no tag, rather than one over the pointer.
 */
export function chooseSide(px: number, total: number, current: Side, box: Box, cursor = CURSOR): Side | "none" {
  const s = scaleOf(cursor);
  const right = roomRight(px, box, s);
  const left = roomLeft(px, box, s);
  if (right >= total + (current === "left" ? GEO.turnBack : 0)) return "right";
  if (left >= total) return "left";
  if (right >= total) return "right";
  return "none";
}

export function fits(side: Side, px: number, total: number, box: Box, cursor = CURSOR): boolean {
  const s = scaleOf(cursor);
  return (side === "right" ? roomRight(px, box, s) : roomLeft(px, box, s)) >= total;
}

/**
 * Where the tag's box stands, for its whole width. On the right `x` is its left end, on the left its left end too, so the end
 * that faces the pointer is `x + w` there. The lead is how far it keeps ahead of a pointer that moves towards it, and it never
 * pushes the tag out of the box. Up and down it only slides to stay inside, which cannot bring it over the pointer: it is
 * always wholly beside it.
 */
export function placeFor(px: number, py: number, total: number, side: Side, lead: number, box: Box, cursor = CURSOR): Rect {
  const s = scaleOf(cursor);
  const ahead = Math.max(0, lead);
  const x =
    side === "right"
      ? px + GEO.nearRight * s + Math.max(0, Math.min(ahead, roomRight(px, box, s) - total))
      : px - GEO.nearLeft * s - total - Math.max(0, Math.min(ahead, roomLeft(px, box, s) - total));
  const y = Math.min(Math.max(py + GEO.drop, box.top + GEO.edge), box.bottom - GEO.edge - GEO.tall);
  return { x, y, w: total, h: GEO.tall };
}
