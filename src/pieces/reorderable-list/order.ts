/**
 * Where the rows stand and go while one of them is lifted. Heights are pixels, from the top of the list, and the rows touch.
 * Nothing here looks at a page, so a test can try every case.
 */

const sum = (heights: readonly number[]): number => heights.reduce((total, height) => total + height, 0);

/**
 * Where the lifted row (`from`) would land if it were let go with its middle `center` pixels from the top of the first row: its
 * place among the rows, from 0. It has passed a row once its middle is past that row's middle, where the row lies at rest, so a
 * row that is tall or short is passed at the same point whichever way the lifted one comes, and nothing flickers.
 */
export function slotAt(heights: readonly number[], from: number, center: number): number {
  let top = 0;
  let slot = from;
  heights.forEach((height, i) => {
    const middle = top + height / 2;
    if (i < from && center < middle) slot--;
    if (i > from && center > middle) slot++;
    top += height;
  });
  return slot;
}

/**
 * How far each row stands from where it lies at rest, while the lifted one is on its way to `slot`: a row that is passed
 * makes way by exactly the lifted row's height, and every other stays. The lifted row itself is 0 here.
 */
export function shifts(heights: readonly number[], from: number, slot: number): number[] {
  const height = heights[from] ?? 0;
  return heights.map((_, i) => {
    if (i === from) return 0;
    const among = i < from ? i : i - 1; // its place if the lifted row were not there
    return (among >= slot ? height : 0) - (i > from ? height : 0);
  });
}

/** How far the lifted row has to go from where it lay, to stand in the opening of `slot`. Upward is negative. */
export function travel(heights: readonly number[], from: number, slot: number): number {
  const others = heights.filter((_, i) => i !== from);
  return sum(others.slice(0, slot)) - sum(heights.slice(0, from));
}

/** The items with the one at `from` taken out and put back at `to`. */
export function reordered<Item>(items: readonly Item[], from: number, to: number): Item[] {
  const next = [...items];
  const [taken] = next.splice(from, 1);
  if (taken !== undefined) next.splice(to, 0, taken);
  return next;
}

/** Pixels the lifted row may stand beyond the first and the last place, so that it is never lost at the end of the list. */
export const OVERSHOOT_PX = 16;

/** The farthest the lifted row may be pulled from where it lay, up and down. */
export function reach(heights: readonly number[], from: number): { readonly least: number; readonly most: number } {
  const before = sum(heights.slice(0, from));
  return { least: -before - OVERSHOOT_PX, most: sum(heights) - before - (heights[from] ?? 0) + OVERSHOOT_PX };
}

/** The page scrolls while a row is held near its edge: pixels a second, up (negative) or down, quicker the nearer the edge. */
const SCROLL_ZONE_PX = 72;
const FASTEST_PX_PER_S = 1100;

export function edgeSpeed(at: number, low: number, high: number): number {
  const zone = Math.min(SCROLL_ZONE_PX, (high - low) / 3);
  if (zone <= 0) return 0;
  if (at < low + zone) return -FASTEST_PX_PER_S * Math.min(1, (low + zone - at) / zone) ** 2;
  if (at > high - zone) return FASTEST_PX_PER_S * Math.min(1, (at - (high - zone)) / zone) ** 2;
  return 0;
}
