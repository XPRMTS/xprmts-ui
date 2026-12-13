import { contrast, cssOf, lightAt, mixed, skyAt, type Color } from "../../behaviours/sky.ts";

const WHITE: Color = [255, 255, 255];
const BLACK: Color = [0, 0, 0];
/** Darker than any ink of the library: one step lighter, and dawn would fall under 4.5 to 1. */
const INK: Color = [2, 3, 10];
/** What every word keeps against all that can lie behind it, and how far the ones that are not chosen step back. */
const READS = 4.6;
const QUIET = 0.4;

export interface Daylight {
  /** The open place from its upper edge to its lower one. Where the time stands it is one even colour. */
  readonly sky: string;
  readonly field: string;
  /** White or near black, whichever reads better on this field. */
  readonly ink: string;
  /** For the words that are not chosen. */
  readonly quiet: string;
  /** The sun or moon. It stands behind the words, and they can be read on it as well as beside it. */
  readonly sun: Color;
  /** On a minute that is not chosen, under its name: it goes away from the ink. */
  readonly veil: string;
  /** The glow around the sun, in its own colour: how strong it is where it begins. It only ever adds light. */
  readonly glow: number;
  /** How dark it is, from 0 to 1. The stars come and go with it. */
  readonly night: number;
}

/** As much of `to` as still lets `ink` be read on it. */
function upTo(field: Color, to: Color, ink: Color): Color {
  if (contrast(ink, to) >= READS) return to;
  let [enough, tooFar] = [0, 1];
  for (let i = 0; i < 7; i++) {
    const half = (enough + tooFar) / 2;
    if (contrast(ink, mixed(field, to, half)) >= READS) enough = half;
    else tooFar = half;
  }
  return mixed(field, to, enough);
}

const known = new Map<number, Daylight>();

/** The open place at a minute, and the words on it: at least 4.5 to 1 at every minute, sun or moon behind them or not. */
export function daylightAt(minute: number): Daylight {
  const at = Math.round(minute);
  const its = known.get(at) ?? workOut(at);
  known.set(at, its);
  return its;
}

const inkOn = (field: Color): Color => (contrast(WHITE, field) > contrast(INK, field) ? WHITE : INK);
const added = (field: Color, light: Color, share: number): Color => field.map((value, i) => Math.round(255 - ((255 - value) * (255 - light[i]! * share)) / 255)) as unknown as Color;

/** The glow is as strong as the ink allows. Light behind black words helps them; behind white ones there is less of it. */
const GLOW = { sun: 0.5, moon: 0.4 };

function workOut(minute: number): Daylight {
  const field = skyAt(minute);
  const ink = inkOn(field);
  const [top, low] = [upTo(field, skyAt(minute, 1), ink), upTo(field, skyAt(minute, 0), ink)];
  const light = lightAt(minute);
  const sun = upTo(field, light.color, ink);
  let glow = GLOW[light.body] * light.strength;
  while (glow > 0.01 && contrast(ink, added(field, sun, glow)) < READS) glow *= 0.9;
  // of all that lies behind words, what leaves them the least
  const worst = [field, top, low, sun, added(field, sun, glow)].reduce((one, other) => (contrast(ink, other) < contrast(ink, one) ? other : one));
  return {
    sky: `linear-gradient(${cssOf(top)}, ${cssOf(field)} 24%, ${cssOf(field)} 76%, ${cssOf(low)})`,
    field: cssOf(field),
    ink: cssOf(ink),
    quiet: cssOf(quietOn(worst, field, ink)),
    sun,
    veil: ink === WHITE ? cssOf(BLACK, 0.26) : cssOf(WHITE, 0.42),
    glow,
    night: Math.min(1, Math.max(0, (contrast(WHITE, field) - 8) / 6)),
  };
}

/** Near dawn and dusk the full ink has little to spare, so there the quiet words step back less, or not at all. */
function quietOn(worst: Color, field: Color, ink: Color): Color {
  let share = QUIET;
  while (share > 0.01 && contrast(mixed(ink, field, share), worst) < READS) share -= 0.02;
  return share > 0.01 ? mixed(ink, field, share) : ink;
}

const at = (x: number, y: number): string => `circle at ${x.toFixed(1)}px ${y.toFixed(1)}px`;

/** The light around the sun at `x` and `y`, as a background. `size` is the sun's, from its middle to its edge. */
export function glowOf({ sun, glow }: Daylight, x: number, y: number, size: number): string {
  const stops = [[1, 1], [0.55, 1.7], [0.22, 2.5], [0.06, 3.3], [0, 4]].map(([share, away]) => `${cssOf(sun, glow * share!)} ${(size * away!).toFixed(1)}px`);
  return `radial-gradient(${at(x, y)}, ${stops.join(", ")})`;
}
/** The sun itself, for the blades beside the open place. */
export const sunOf = ({ sun }: Daylight, x: number, y: number, size: number): string => `radial-gradient(${at(x, y)}, ${cssOf(sun)} ${(size - 0.5).toFixed(1)}px, ${cssOf(sun, 0)} ${(size + 0.5).toFixed(1)}px)`;

/** The seam between two blades. It belongs to the sky, not to the page: the same on a light ground and a dark one, so it is no token. */
export const DUSK = cssOf([4, 6, 30], 0.26);

/** A blade is a slit in the same sky, open at the middle of its hour. One that has only come out beside the open place by a `share` still has the sky of the minute in there, so it is never a bright line. */
export function slitAt(hour: number, share = 1, minute = 0): string {
  const middle = minute + (hour * 60 + 30 - minute) * share;
  const colors = [1, 0.75, 0.5, 0.25, 0].map((height) => cssOf(skyAt(middle, height)));
  return `linear-gradient(${colors.join(", ")})`;
}
