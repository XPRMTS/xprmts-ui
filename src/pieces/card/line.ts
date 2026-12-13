/** A point of the picture in hundredths of its width and height, from the left and from above. */
interface Spot {
  readonly x: number;
  readonly y: number;
  /** Where it lies once the line is straight: it runs down the left side, with as much room for every stop. */
  readonly aim: number;
  readonly isStop: boolean;
}

export interface Line {
  readonly spots: readonly Spot[];
  /** Straight from point to point, as in a day of hours. Otherwise it is one soft curve. */
  readonly hasCorners: boolean;
}

/**
 * Down and across are two movements, each `takes` this share of the whole. Every point finds its row first, and those where it is
 * pulled go first. Only then do they gather at the side, in their order. So no stop runs into another, and the line never crosses itself.
 */
const DOWN = { later: 0.2, takes: 0.45 };
const ACROSS = { begins: 0.1, later: 0.3, takes: 0.6 };

const soft = (share: number): number => share * share * (3 - 2 * share);
const inside = (share: number): number => Math.min(1, Math.max(0, share));
const short = (value: number): string => String(Math.round(value * 100) / 100);

/**
 * Reads `"0,78* 10,60 34,40* 100,14*"`: the points of the line in order, each `x,y`, with a star at every stop. Stops lie one
 * below the other later, and what is between two of them is shared out evenly there.
 */
export function readLine(written: string, hasCorners = false): Line {
  const all = written.trim().split(/\s+/).map((one) => {
    const [x = 0, y = 0] = one.split(",").map(parseFloat);
    return { x, y, isStop: one.endsWith("*") };
  });
  const stops = all.flatMap(({ isStop }, i) => (isStop ? [i] : []));
  const rowOf = (stop: number): number => ((stop + 0.5) / Math.max(1, stops.length)) * 100;
  const spots = all.map((spot, i) => {
    const next = stops.findIndex((at) => at >= i);
    if (next < 1) return { ...spot, aim: rowOf(next < 0 ? Math.max(0, stops.length - 1) : 0) };
    const [from, to] = [stops[next - 1]!, stops[next]!];
    return { ...spot, aim: rowOf(next - 1 + (i - from) / (to - from)) };
  });
  return { spots, hasCorners };
}

/**
 * The line on its way from the picture, 0, to the straight one, 1. It is pulled straight from `from`, a share of the width: what
 * lies there goes first. At both ends it is exactly one or the other, wherever it was pulled from.
 */
export function drawLine({ spots, hasCorners }: Line, share: number, from = 0): { readonly way: string; readonly stops: string } {
  const now = spots.map(({ x, y, aim, isStop }) => {
    const down = soft(inside((share - DOWN.later * Math.abs(x / 100 - from)) / DOWN.takes));
    const across = soft(inside((share - ACROSS.begins - (ACROSS.later * x) / 100) / ACROSS.takes));
    return { x: x * (1 - across), y: y + (aim - y) * down, isStop };
  });
  const at = (i: number): { x: number; y: number } => now[Math.min(now.length - 1, Math.max(0, i))]!;
  const pair = (x: number, y: number): string => `${short(x)} ${short(y)}`;
  const way = now.map(({ x, y }, i) => {
    if (i === 0) return `M${pair(x, y)}`;
    if (hasCorners) return `L${pair(x, y)}`;
    // the curve leaves and reaches each point in the direction of its two neighbours
    const [a, b, d] = [at(i - 2), at(i - 1), at(i + 1)];
    return `C${pair(b.x + (x - a.x) / 6, b.y + (y - a.y) / 6)} ${pair(x - (d.x - b.x) / 6, y - (d.y - b.y) / 6)} ${pair(x, y)}`;
  });
  // a dot is a way of no length with a round end: it stays round however wide the picture is
  return { way: way.join(""), stops: now.flatMap(({ x, y, isStop }) => (isStop ? [`M${pair(x, y)}h.01`] : [])).join("") };
}
