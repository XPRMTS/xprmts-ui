/** The scale of a chart: where it begins and ends, and the round steps between. */
export interface Scale {
  readonly lo: number;
  readonly hi: number;
  readonly steps: readonly number[];
}

const ROUND = [1, 2, 2.5, 5, 10];

/** The smallest round number that is at least this: 1, 2, 2.5 or 5 times a power of ten. */
function roundUp(least: number): number {
  const power = 10 ** Math.floor(Math.log10(least));
  return ROUND.find((step) => step * power >= least * (1 - 1e-9))! * power;
}

/**
 * A scale for bars. Zero is always on it, so a bar twice as long is twice as much. `parts` is how many steps there is room for.
 * Missing values don't count. Without any, and where all of them are zero, it runs up to 100 and to 1.
 */
export function scaleFor(values: readonly (number | null)[], parts: number): Scale {
  const known = values.filter((value) => value !== null && Number.isFinite(value)) as number[];
  const lowest = known.reduce((least, value) => Math.min(least, value), 0);
  const highest = known.reduce((most, value) => Math.max(most, value), known.length > 0 ? 0 : 100);
  const span = highest - lowest || 1;
  let step = roundUp(span / Math.max(1, parts));
  const firstOf = (size: number): number => Math.floor(lowest / size + 1e-9);
  const lastOf = (size: number): number => Math.max(firstOf(size) + 1, Math.ceil(highest / size - 1e-9));
  // rounded outwards at both ends it can be one step more than there is room for
  while (lastOf(step) - firstOf(step) > Math.max(2, parts + 1)) step = roundUp(step * 1.01);
  const steps = Array.from({ length: lastOf(step) - firstOf(step) + 1 }, (_, i) => Number(((firstOf(step) + i) * step).toPrecision(12)));
  return { lo: steps[0]!, hi: steps.at(-1)!, steps };
}

/**
 * A scale for lines. It has zero when the lowest value is under half the highest (or the other way round below zero), and
 * stays near the data otherwise, so that a line of 18 to 24 isn't a flat band. `zero` asks for zero in any case.
 */
export function scaleAround(values: readonly (number | null)[], parts: number, zero = false): Scale {
  const known = values.filter((value) => value !== null && Number.isFinite(value)) as number[];
  const [lowest, highest] = [Math.min(...known), Math.max(...known)];
  const isNear = known.length > 0 && highest > lowest && ((lowest > 0 && lowest >= highest / 2) || (highest < 0 && highest <= lowest / 2));
  if (zero || !isNear) return scaleFor(values, parts);
  const span = highest - lowest;
  let step = roundUp(span / Math.max(1, parts));
  const firstOf = (size: number): number => Math.floor(lowest / size + 1e-9);
  const lastOf = (size: number): number => Math.max(firstOf(size) + 1, Math.ceil(highest / size - 1e-9));
  while (lastOf(step) - firstOf(step) > Math.max(2, parts + 1)) step = roundUp(step * 1.01);
  const steps = Array.from({ length: lastOf(step) - firstOf(step) + 1 }, (_, i) => Number(((firstOf(step) + i) * step).toPrecision(12)));
  return { lo: steps[0]!, hi: steps.at(-1)!, steps };
}
