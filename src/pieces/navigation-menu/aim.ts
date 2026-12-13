/** Where a pointer is going, and what a panel still hides. Numbers only, so that a test can ask. */

interface At {
  readonly x: number;
  readonly y: number;
}
export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** How far beside the panel a hand may aim and still mean it. */
const SLACK = 16;

/** Whether someone who went from `from` to `to` gets into the panel by going on like this. */
export function isOnTheWay(from: At, to: At, panel: Box): boolean {
  const edge = to.y < panel.top ? panel.top : to.y > panel.bottom ? panel.bottom : to.y;
  const down = edge - to.y;
  if (down === 0) return to.x >= panel.left && to.x <= panel.right;
  const went = to.y - from.y;
  if (went * down <= 0) return false; // along the row, or away
  const x = to.x + ((to.x - from.x) * down) / went;
  return x >= panel.left - SLACK && x <= panel.right + SLACK;
}

/** Straight between an entry and its panel: the gap there belongs to both. */
export function isBetween({ x, y }: At, entry: Box, panel: Box): boolean {
  const [top, bottom] = panel.top >= entry.bottom ? [entry.bottom, panel.top] : [panel.bottom, entry.top];
  return y >= top - 1 && y <= bottom + 1 && x >= entry.left && x <= entry.right;
}

/** Within this many px of an edge that comes closer, words fade, so that the edge never reaches them. */
const FADE = 64;

/**
 * How much of a line of words may be seen while the panel around it changes: 1 where the edges stand as they will in the
 * end, and 0 before one of them touches it.
 */
export function shareSeen(words: Box, now: Box, end: Box): number {
  const sides = [
    [now.bottom - words.bottom, end.bottom - words.bottom],
    [words.top - now.top, words.top - end.top],
    [now.right - words.right, end.right - words.right],
    [words.left - now.left, words.left - end.left],
  ] as const;
  const share = Math.min(...sides.map(([room, last]) => (last <= 1 ? 1 : (room - 1) / (Math.min(last, FADE) - 1))));
  const x = Math.max(0, Math.min(1, share));
  return x * x * (3 - 2 * x);
}

export const mix = (from: number, to: number, share: number): number => from + (to - from) * share;
