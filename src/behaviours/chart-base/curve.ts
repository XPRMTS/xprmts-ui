/** A run of values that are all there, as points in px. A gap in the data ends one and begins the next. */
export interface Run {
  readonly xs: readonly number[];
  readonly ys: readonly number[];
  /** The slope at each point, limited so that between two values the curve never leaves them. */
  readonly slopes: readonly number[];
}

/** Slopes for a monotone cubic (Fritsch and Carlson): the curve is as soft as it can be and stays between its neighbours. */
export function slopesOf(xs: readonly number[], ys: readonly number[]): number[] {
  const n = xs.length;
  if (n < 2) return [0];
  const gap = (i: number): number => Math.max(1e-9, xs[i + 1]! - xs[i]!);
  const secant = Array.from({ length: n - 1 }, (_, i) => (ys[i + 1]! - ys[i]!) / gap(i));
  const slopes = secant.map((_, i) => (i === 0 ? secant[0]! : secant[i - 1]! * secant[i]! <= 0 ? 0 : (secant[i - 1]! + secant[i]!) / 2));
  slopes.push(secant[n - 2]!);
  for (let i = 0; i < n - 1; i++) {
    if (secant[i] === 0) slopes[i] = slopes[i + 1] = 0;
    else {
      const [a, b] = [slopes[i]! / secant[i]!, slopes[i + 1]! / secant[i]!];
      const big = Math.hypot(a, b);
      if (big > 3) {
        slopes[i] = (3 * a * secant[i]!) / big;
        slopes[i + 1] = (3 * b * secant[i]!) / big;
      }
    }
  }
  return slopes;
}

export const runOf = (xs: readonly number[], ys: readonly number[]): Run => ({ xs, ys, slopes: slopesOf(xs, ys) });

const round = (value: number): number => Math.round(value * 100) / 100;

/** The curve through a run as an SVG path. Its control points stand a third of the way across, so x is a straight line of t. */
export function pathOf({ xs, ys, slopes }: Run): string {
  let path = `M${round(xs[0]!)} ${round(ys[0]!)}`;
  for (let i = 0; i < xs.length - 1; i++) {
    const third = (xs[i + 1]! - xs[i]!) / 3;
    path += `C${round(xs[i]! + third)} ${round(ys[i]! + slopes[i]! * third)} ${round(xs[i + 1]! - third)} ${round(ys[i + 1]! - slopes[i + 1]! * third)} ${round(xs[i + 1]!)} ${round(ys[i + 1]!)}`;
  }
  return path;
}

/** Where the curve is at this x, or `null` outside the run. */
export function yAt({ xs, ys, slopes }: Run, x: number): number | null {
  const last = xs.length - 1;
  if (x < xs[0]! - 1e-6 || x > xs[last]! + 1e-6) return null;
  if (last === 0) return ys[0]!;
  let i = 0;
  while (i < last - 1 && x > xs[i + 1]!) i++;
  const width = xs[i + 1]! - xs[i]!;
  const t = Math.max(0, Math.min(1, (x - xs[i]!) / width));
  const [t2, t3] = [t * t, t * t * t];
  return (2 * t3 - 3 * t2 + 1) * ys[i]! + (t3 - 2 * t2 + t) * width * slopes[i]! + (-2 * t3 + 3 * t2) * ys[i + 1]! + (t3 - t2) * width * slopes[i + 1]!;
}

/**
 * Spreads wanted heights apart so that no two are nearer than `gap`, keeping their order, inside `[lo, hi]`. Those that are too close
 * move away from their middle, as far up as down.
 */
export function apart(wanted: readonly number[], gap: number, lo: number, hi: number): number[] {
  const order = wanted.map((_, i) => i).sort((a, b) => wanted[a]! - wanted[b]! || a - b);
  // what each block of neighbours would like its lowest to be, on average
  const blocks: { sum: number; count: number }[] = [];
  const lowest = ({ sum, count }: { readonly sum: number; readonly count: number }): number => sum / count;
  order.forEach((i, j) => {
    let block = { sum: wanted[i]! - j * gap, count: 1 };
    while (blocks.length > 0 && lowest(blocks.at(-1)!) >= lowest(block)) {
      const before = blocks.pop()!;
      block = { sum: before.sum + block.sum, count: before.count + block.count };
    }
    blocks.push(block);
  });
  const most = hi - (wanted.length - 1) * gap;
  const places = blocks.flatMap((block) => Array.from({ length: block.count }, () => Math.max(lo, Math.min(most, lowest(block)))));
  const out: number[] = [];
  order.forEach((i, j) => (out[i] = places[j]! + j * gap));
  return out;
}
