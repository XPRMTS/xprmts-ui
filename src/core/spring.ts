/**
 * One spring for the whole library. A spring is a stiffness and a damping ratio (zeta); the same closed-form motion
 * drives the JavaScript animations and is sampled into the CSS linear() curves, so the two cannot drift apart.
 *
 * Nothing here bounces: zeta stays between 0.94 (settles with an overshoot too small to see) and 1 (no overshoot).
 */

export interface Spring {
  readonly stiffness: number;
  readonly zeta: number;
}

export interface SpringStart {
  readonly from: number;
  readonly to: number;
  /** Units per second, so a thing let go mid-drag carries on at the hand's speed. */
  readonly velocity?: number;
  /**
   * How many pixels one unit of the value stands for: 1 where it counts pixels, the length of the way where it is a share of one.
   * Said, it runs until less than half a pixel is left. Left out, only until a thousandth of its way is, and that can be seen on
   * a long one.
   */
  readonly px?: number | undefined;
}

export interface SpringState {
  readonly value: number;
  readonly velocity: number;
  readonly done: boolean;
}

/** What a spring may be, also from a panel or a link, and how finely it is set. The one under a finger is among the stiffest. */
export const springLimits = { stiffness: { min: 40, max: 1600, step: 1 }, zeta: { min: 0.94, max: 1, step: 0.01 } } as const;

/** Close enough to the target to stop, as a share of the distance travelled: 0.3px on a 300px move. */
const REST = 0.001;

/**
 * Where a movement may end: with less than this left of it, in pixels. A piece never ends one earlier by setting the value to
 * its target. What comes next may begin before that, and the movement runs out by itself under it.
 */
export const LANDS_PX = 0.5;

/** Points in a linear() curve. 44 keeps it within half a percent of the true spring (tested). */
const CURVE_POINTS = 44;

export function defineSpring(stiffness: number, zeta: number): Spring {
  const { zeta: z, stiffness: k } = springLimits;
  if (!(zeta >= z.min && zeta <= z.max)) throw new RangeError(`spring zeta ${zeta} is outside ${z.min} to ${z.max}`);
  if (!(stiffness >= k.min && stiffness <= k.max)) {
    throw new RangeError(`spring stiffness ${stiffness} is outside ${k.min} to ${k.max}`);
  }
  return { stiffness, zeta };
}

/** Where the spring is, `seconds` after it was let go. Refuses a spring that `defineSpring` would. */
export function springMotion(spring: Spring, start: SpringStart): (seconds: number) => SpringState {
  const { stiffness, zeta } = defineSpring(spring.stiffness, spring.zeta);
  const { from, to, velocity = 0, px = 0 } = start;
  const omega = Math.sqrt(stiffness);
  const decay = zeta * omega;
  const wave = omega * Math.sqrt(1 - zeta ** 2); // 0 when critically damped
  const offset = from - to;
  const push = velocity + decay * offset;
  const rest = Math.min(REST * Math.max(Math.abs(offset), Math.abs(velocity) / omega), px > 0 ? LANDS_PX / px : Infinity);

  return (seconds) => {
    const fade = Math.exp(-decay * seconds);
    const cos = Math.cos(wave * seconds);
    const sin = wave === 0 ? seconds : Math.sin(wave * seconds) / wave;
    const x = fade * (offset * cos + push * sin);
    const v = fade * (push * cos - offset * wave ** 2 * sin) - decay * x;
    const done = Math.abs(x) <= rest && Math.abs(v) <= rest * omega;
    return done ? { value: to, velocity: 0, done } : { value: to + x, velocity: v, done };
  };
}

/** Seconds a spring takes to settle from rest. */
export function springDuration(spring: Spring): number {
  const at = springMotion(spring, { from: 0, to: 1 });
  const step = 1 / 240;
  let seconds = step;
  while (!at(seconds).done) seconds += step;
  return seconds;
}

/** The spring as a CSS easing, for use with `springDuration`. */
export function springCurve(spring: Spring): string {
  const at = springMotion(spring, { from: 0, to: 1 });
  const duration = springDuration(spring);
  const points = Array.from({ length: CURVE_POINTS + 1 }, (_, i) => at((duration * i) / CURVE_POINTS).value);
  return `linear(${points.map((value) => Number(value.toFixed(3))).join(", ")})`;
}
