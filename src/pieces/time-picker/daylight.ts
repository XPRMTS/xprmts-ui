import { clamp } from "./clock.ts";

export type Ground = "light" | "dark";

type Triple = readonly [number, number, number];
/** A minute of the day, then lightness, chroma and hue in OKLCH. Between two stops the colour runs straight in OKLab. */
type Stop = readonly [minute: number, lightness: number, chroma: number, hue: number];

/** From 6:42 to 19:05 both grounds share their light. The night is lighter on a dark ground, to stand out from it. */
const BY_DAY: readonly Stop[] = [
  [402, 0.67, 0.11, 18],
  [468, 0.83, 0.1, 55],
  [552, 0.89, 0.092, 84],
  // yellow turns to blue within 22 minutes, and back within 24, so every half hour is clearly one or the other
  [666, 0.9, 0.08, 93],
  [677, 0.895, 0.015, 95],
  [688, 0.88, 0.045, 230],
  [780, 0.855, 0.06, 234],
  [876, 0.85, 0.062, 236],
  [963, 0.865, 0.05, 235],
  [975, 0.885, 0.015, 90],
  [987, 0.885, 0.07, 82],
  [1050, 0.84, 0.095, 68],
  [1116, 0.74, 0.13, 42],
  [1145, 0.71, 0.13, 30],
];
const STOPS: Readonly<Record<Ground, readonly Stop[]>> = {
  light: [
    [0, 0.25, 0.065, 277],
    [276, 0.29, 0.08, 283],
    [348, 0.43, 0.095, 320],
    ...BY_DAY,
    [1165, 0.53, 0.138, 14],
    [1230, 0.39, 0.11, 322],
    [1320, 0.29, 0.08, 284],
    [1440, 0.25, 0.065, 277],
  ],
  dark: [
    [0, 0.38, 0.09, 277],
    [276, 0.4, 0.095, 283],
    [348, 0.47, 0.1, 320],
    ...BY_DAY,
    [1165, 0.54, 0.138, 14],
    [1230, 0.45, 0.115, 322],
    [1320, 0.4, 0.095, 286],
    [1440, 0.38, 0.09, 277],
  ],
};

const WHITE: Triple = [255, 255, 255];
/** Darker than any ink of the library: one step lighter, and dawn would fall under 4.5 to 1. */
const INK: Triple = [2, 3, 10];
/** How far words that are not chosen step back towards the field, and the contrast they never go under. */
const QUIET = { share: 0.42, contrast: 4.6 };
/** The box under the chosen minutes goes away from their ink, so they read better on it than on the field. */
const BOX = { underWhite: 0.26, underInk: 0.5 };

const mix = (from: Triple, to: Triple, share: number): Triple => from.map((value, i) => value + (to[i]! - value) * share) as unknown as Triple;

const toLab = ([, lightness, chroma, hue]: Stop): Triple => {
  const angle = (hue * Math.PI) / 180;
  return [lightness, chroma * Math.cos(angle), chroma * Math.sin(angle)];
};

/** OKLab to the whole numbers of sRGB that a screen gets, so the contrast is worked out on what is seen. */
function toRgb([lightness, a, b]: Triple): Triple {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const channels = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return channels.map((channel) => {
    const c = clamp(channel, 0, 1);
    return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
  }) as unknown as Triple;
}

function luminance(color: Triple): number {
  const [r, g, b] = color.map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
function contrast(one: Triple, other: Triple): number {
  const [a, b] = [luminance(one), luminance(other)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function fieldAt(minute: number, ground: Ground): Triple {
  const stops = STOPS[ground];
  const next = clamp(stops.findIndex(([at]) => at >= minute), 1, stops.length - 1);
  const [from, to] = [stops[next - 1]!, stops[next]!];
  return toRgb(mix(toLab(from), toLab(to), clamp((minute - from[0]) / (to[0] - from[0]), 0, 1)));
}

/** Near dawn and dusk the full ink has little to spare, so there the quiet words step back less, or not at all. */
function quietOn(field: Triple, ink: Triple): Triple {
  const back = (share: number): Triple => mix(ink, field, share).map(Math.round) as unknown as Triple;
  if (contrast(back(QUIET.share), field) >= QUIET.contrast) return back(QUIET.share);
  let [enough, tooFar] = [0, QUIET.share];
  for (let i = 0; i < 7; i++) {
    const half = (enough + tooFar) / 2;
    if (contrast(back(half), field) >= QUIET.contrast) enough = half;
    else tooFar = half;
  }
  return back(enough);
}

const css = (color: Triple): string => `rgb(${color.join(" ")})`;

/** The colour of the sky at a minute, as it is drawn on a light or a dark ground. */
export const skyAt = (minute: number, ground: Ground): string => css(fieldAt(minute, ground));

export interface Daylight {
  readonly field: string;
  /** White or near black, whichever reads better on this field. */
  readonly ink: string;
  /** For the words that are not chosen. */
  readonly quiet: string;
  /** Under the chosen minutes, which have the full ink. */
  readonly box: string;
}

/** The field of one minute and the words on it: at least 4.5 to 1 at every minute, on both grounds. */
export function daylightAt(minute: number, ground: Ground): Daylight {
  const field = fieldAt(minute, ground);
  const ink = contrast(WHITE, field) > contrast(INK, field) ? WHITE : INK;
  const box = (ink === WHITE ? mix(field, [0, 0, 0], BOX.underWhite) : mix(field, WHITE, BOX.underInk)).map(Math.round) as unknown as Triple;
  return { field: css(field), ink: css(ink), quiet: css(quietOn(field, ink)), box: css(box) };
}
