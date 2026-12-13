/**
 * The light of one real day, and nothing else: the colour of the sky at a minute and a height, and where its light comes
 * from. It knows no component and no page. A minute is counted from midnight, 0 to 1440, and may be a fraction.
 *
 *   const { x, height, strength } = lightAt(18 * 60);            // a low sun on the right
 *   shadow = { x: -x * 40 * (1 - height), color: cssOf(skyAt(18 * 60, 0)), opacity: strength };
 */

/** Red, green and blue as a screen gets them, whole numbers from 0 to 255. */
export type Color = readonly [number, number, number];

export interface Light {
  readonly body: "sun" | "moon";
  /** Its way over the sky: 0 where it rises, on the left, and 1 where it sets. */
  readonly along: number;
  /** The same as a direction, for shadows: -1 is light from the left, 0 from above, 1 from the right. */
  readonly x: number;
  /** 0 at the horizon, 1 at its highest. */
  readonly height: number;
  /** How much light it gives: 0 as it rises and sets, where sun and moon change places, and soon 1. */
  readonly strength: number;
  readonly color: Color;
}

/** The light stands highest here, and the sky is as wide on either side of it. */
const HIGH = 13 * 60;
export const SUNRISE = 6.1 * 60;
export const SUNSET = 19.9 * 60;
const DAY = 1440;

type Lab = readonly [number, number, number];
type Stops = readonly (readonly [at: number, color: Lab])[];

/** The sky halfway up, by the hour. Between two of them it runs straight in OKLab. */
const SKY = stops([
  [0, 0x141a4c], [3.6, 0x1c2260], [4.9, 0x3c2f86], [5.7, 0x7a3d94], [6.4, 0xd0527f], [7.1, 0xff8768], [7.9, 0xffb06c], [8.8, 0xffcf7e],
  [9.8, 0xd8eef0], [11, 0xa6dcff], [13, 0x86ccff], [15, 0xa0d6fb], [16.1, 0xd9ece6], [17, 0xffd07a], [17.8, 0xffac56], [18.7, 0xff8044],
  [19.4, 0xf0535c], [20.1, 0xb23c88], [20.9, 0x6a3396], [21.8, 0x342c80], [22.9, 0x1b215e], [24, 0x141a4c],
]);
/** The sun from the horizon to its highest, always brighter than the sky it stands in, and the moon, which is a quiet light: white words can be read on it. */
const SUN = stops([[0, 0xff9a3a], [0.15, 0xffba44], [0.31, 0xffe05c], [0.55, 0xfff08e], [1, 0xfff9d4]]);
const MOON: Color = [99, 108, 194];

function stops(list: readonly (readonly [number, number])[]): Stops {
  return list.map(([at, color]) => [at, labOf([color >> 16, (color >> 8) & 255, color & 255])]);
}
function between(list: Stops, at: number): Color {
  const next = Math.min(list.length - 1, Math.max(1, list.findIndex(([stop]) => stop >= at)));
  const [from, to] = [list[next - 1]!, list[next]!];
  return rgbOf(blend(from[1], to[1], clamp((at - from[0]) / (to[0] - from[0]))));
}

const blend = (from: Lab, to: Lab, share: number): Lab => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share];

/**
 * The colour of the sky at a minute. `height` is 0 at the horizon and 1 overhead: the day comes up from the horizon and
 * stays there longest, so overhead it is nearer to the night, and low down nearer to noon.
 */
export function skyAt(minute: number, height = 0.5): Color {
  const from = minute - HIGH;
  return between(SKY, Math.min(24, Math.max(0, (HIGH + from * (1 + 0.16 * (2 * height - 1))) / 60)));
}

/** The sun by day and the moon by night. One goes down on the right before the other comes up on the left. */
export function lightAt(minute: number): Light {
  const at = ((minute % DAY) + DAY) % DAY;
  const isDay = at >= SUNRISE && at < SUNSET;
  const along = isDay ? (at - SUNRISE) / (SUNSET - SUNRISE) : ((at - SUNSET + DAY) % DAY) / (DAY - SUNSET + SUNRISE);
  const height = Math.sin(Math.PI * along);
  const risen = clamp(height / 0.3);
  return { body: isDay ? "sun" : "moon", along, x: -Math.cos(Math.PI * along), height, strength: risen * risen * (3 - 2 * risen), color: isDay ? between(SUN, height) : MOON };
}

// ---- colours

export const cssOf = (color: Color, opacity = 1): string => (opacity === 1 ? `rgb(${color.join(" ")})` : `rgb(${color.join(" ")} / ${opacity.toFixed(3)})`);
export const mixed = (from: Color, to: Color, share: number): Color => from.map((value, i) => Math.round(value + (to[i]! - value) * share)) as unknown as Color;

const luminance = ([r, g, b]: Color): number => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
/** How far apart two colours are, from 1 to 21, as WCAG counts it. */
export function contrast(one: Color, other: Color): number {
  const [a, b] = [luminance(one), luminance(other)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}
function linear(value: number): number {
  return value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4;
}
function labOf(color: Color): Lab {
  const [r, g, b] = color.map(linear) as unknown as Color;
  const l = Math.cbrt(0.412221 * r + 0.536333 * g + 0.051446 * b);
  const m = Math.cbrt(0.211903 * r + 0.6807 * g + 0.107397 * b);
  const s = Math.cbrt(0.088302 * r + 0.281719 * g + 0.629979 * b);
  return [0.210454 * l + 0.793618 * m - 0.004072 * s, 1.977998 * l - 2.428592 * m + 0.450594 * s, 0.025904 * l + 0.782772 * m - 0.808676 * s];
}
function rgbOf([lightness, a, b]: Lab): Color {
  const l = (lightness + 0.396338 * a + 0.215804 * b) ** 3;
  const m = (lightness - 0.105561 * a - 0.063854 * b) ** 3;
  const s = (lightness - 0.089484 * a - 1.291486 * b) ** 3;
  return [4.076742 * l - 3.307712 * m + 0.23097 * s, -1.268438 * l + 2.609757 * m - 0.341319 * s, -0.004196 * l - 0.703419 * m + 1.707615 * s].map((channel) => {
    const c = clamp(channel);
    return Math.round(255 * (c <= 0.003131 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
  }) as unknown as Color;
}
