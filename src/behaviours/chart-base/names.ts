/** Between two names that stand side by side at rest, and beside the one being read. */
const APART = 12;
const APART_READING = 8;

export interface Place {
  /** Its middle and its width, in px from the start. */
  readonly at: number;
  readonly wide: number;
}

const apart = (a: Place, b: Place): number => Math.abs(a.at - b.at) - (a.wide + b.wide) / 2;

/** Which names there is room for: all of them, or every second, third and so on, with the last one among them where that works out. */
export function namesShown(places: readonly Place[]): ReadonlySet<number> {
  const last = places.length - 1;
  const every = (step: number): number[] => places.flatMap((_, i) => (i % step === 0 ? [i] : []));
  const fits = (shown: readonly number[]): boolean => shown.every((i, j) => j === 0 || apart(places[shown[j - 1]!]!, places[i]!) >= APART);
  let step = 1;
  while (step <= last && !fits(every(step))) step++;
  for (const wider of [step, step + 1, step + 2]) if (last > 0 && last % wider === 0 && wider <= last) return new Set(every(wider));
  return new Set(every(step));
}

/** The same while one is read: that one is always there, and whichever would touch it is not. */
export function namesBeside(shown: ReadonlySet<number>, places: readonly Place[], read: number): ReadonlySet<number> {
  const it = places[read];
  if (!it) return shown;
  return new Set([...[...shown].filter((i) => i !== read && apart(places[i]!, it) >= APART_READING), read]);
}
