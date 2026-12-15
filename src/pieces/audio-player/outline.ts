import type { Shape } from "./shape.ts";
import type { Way } from "./way.ts";

/**
 * The sound as one area, in whole pixels of the screen: every column has the loudest moment of its stretch, so no peak is ever
 * lost, and no edge is soft. `gap` is how far the two halves stand apart in the stretch under the hand.
 */
export function outline(shape: Shape, way: Way, seconds: number, at: { readonly width: number; readonly middle: number; readonly high: number; readonly line: number; readonly gap: number }): string {
  const count = shape.length / 2;
  const { width, middle, high, line, gap } = at;
  const swing = (x: number, side: 0 | 1): number => {
    if (!count) return 0;
    const from = (way.time(x) / seconds) * count;
    const to = (way.time(x + 1) / seconds) * count;
    if (to - from < 1) {
      // between two measured stretches: on the way from one to the other
      const place = Math.min(count - 1, Math.max(0, (from + to) / 2 - 0.5));
      const before = Math.floor(place);
      const one = shape[before * 2 + side]!;
      return one + (place - before) * ((shape[before * 2 + 2 + side] ?? one) - one);
    }
    let most = 0;
    for (let i = Math.floor(from), end = Math.min(count, Math.ceil(to)); i < end; i++) most = Math.max(most, shape[i * 2 + side]!);
    return most;
  };
  const [opens, shuts] = [Math.round(way.from), Math.round(way.to)];
  const apart = (x: number): number => (x >= opens && x < shuts ? gap : 0);
  let up = `M0 ${middle}`;
  let down = `M0 ${middle}`;
  for (let x = 0; x < width; x++) {
    const g = apart(x);
    up += `V${middle - g - Math.max(line, Math.round((swing(x, 0) / 99) * high))}h1`;
    down += `V${middle + g + Math.max(g ? line : 0, Math.round((swing(x, 1) / 99) * high))}h1`;
  }
  const back = (side: 1 | -1): string => (gap ? `V${middle}H${shuts}V${middle + side * gap}H${opens}V${middle}H0Z` : `V${middle}H0Z`);
  return up + back(-1) + down + back(1);
}
