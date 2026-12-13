import type { Level } from "../../behaviours/speed.ts";

/** What the grain is made of: the strength it may have, how often it jumps, and where it stands in each frame. */

/** The most grain that keeps text above 4.5:1, and the least that can be told from none. */
export const STRENGTH = { least: 0.02, most: 0.08 } as const;
/** Film shot on twos: 12 different frames a second, each held for a twelfth of it. */
export const JUMPS = 12;
/** One loop of the jumps is one second long. */
export const LOOP_MS = 1000;
/**
 * How many jumps a second each level of the speed guard makes: film on twos, on threes, on fours, and one held frame. The grain
 * is the same at every level, with the same specks in the same size. Only how often it jumps changes, and a change is made at
 * the end of a loop, where every level stands in the same place.
 */
export const JUMPS_AT: Readonly<Record<Level, number>> = { full: JUMPS, light: 8, lean: 6, still: 1 };

function random(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Where the layer stands in each frame of the loop, in whole device pixels inside one tile, each at least a quarter tile from the one
 * before, so that no frame looks like a slide. Every loop begins in the same first place, drawn the same way. A loop of fewer frames
 * than the full one is drawn the same way and is its own set of places: its last is also a quarter tile from its first, which the
 * full loop, as it shipped, does not ask, so that its places do not move.
 */
export function jumpsFor(n: number, count: number = JUMPS): readonly { readonly x: number; readonly y: number }[] {
  const next = random(11);
  const around = (a: number, b: number): number => Math.min(Math.abs(a - b), n - Math.abs(a - b));
  const out: { x: number; y: number }[] = [];
  for (let last = { x: 0, y: 0 }; out.length < count; ) {
    const at = { x: Math.floor(next() * n), y: Math.floor(next() * n) };
    if (out.length > 0 && Math.hypot(around(at.x, last.x), around(at.y, last.y)) < n / 4) continue;
    if (count < JUMPS && count > 1 && out.length === count - 1 && Math.hypot(around(at.x, out[0]!.x), around(at.y, out[0]!.y)) < n / 4) continue;
    out.push(at);
    last = at;
  }
  return out;
}

