/**
 * The color work of the ambient light, with no page in it: reading a color, picking one from a work's pixels, and clamping it
 * so that it can be read as text and shown as light. Everything here is plain arithmetic, so the tests can check it exactly.
 */

/** Red, green and blue, 0 to 255. */
export type Rgb = readonly [number, number, number];

interface Lch {
  readonly l: number;
  readonly c: number;
  readonly h: number;
}

/** What text in the work's color has to reach against its ground: 4.5 to 1, the bar for small text, with 0.1 to spare. */
export const TEXT_CONTRAST = 4.6;
/**
 * The light on a dark ground: the work's color, its lightness held between `least` and `most`, its chroma between `floor` and
 * `chroma`. The floors are there so that a quiet color (moss, olive) is seen as a pool of its own color, as a red is.
 */
export const DARK_LIGHT = { least: 0.66, most: 0.68, floor: 0.15, chroma: 0.15 } as const;
/**
 * The light on a light ground: a pale tint of the work's color, lightness at least `least`, chroma between `floor` and `chroma`,
 * at full strength: pale enough that it is still quieter than in the dark.
 */
export const LIGHT_LIGHT = { least: 0.78, floor: 0.15, chroma: 0.15, strength: 1 } as const;
/**
 * A work with this much chroma or more is a color, and its light gets the whole chroma floor. One with less gets less of it, so
 * a gray work stays gray and no color is made up.
 */
export const COLORED = 0.06;
/**
 * How strong each pool of light in the stylesheet is: in a box (as on tetraxp) and on the card. Text is clamped against the
 * strongest place of the strongest, so one pair of colors holds wherever the piece paints.
 */
export const POOLS = { box: [0.22, 0.12], card: [0.34, 0.16] } as const;
export const GLOW_MOST = Math.max(...Object.values(POOLS).map(([one, other]) => 1 - (1 - one) * (1 - other)));
/** A text color closer than this to gray is no color of the work: the house ink stands instead. */
const LEAST_CHROMA = 0.02;

const toLinear = (channel: number): number => {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const fromLinear = (c: number): number => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/** WCAG relative luminance. */
export function luminance([r, g, b]: Rgb): number {
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** WCAG contrast of two colors, 1 to 21. */
export function contrast(one: Rgb, other: Rgb): number {
  const [hi, lo] = [luminance(one), luminance(other)].sort((a, b) => b - a) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

function toOklab([r, g, b]: Rgb): [number, number, number] {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

/** Linear sRGB, which may lie outside 0 to 1 where the color is outside sRGB. */
function oklabToLinear(L: number, a: number, b: number): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

export function toOklch(rgb: Rgb): Lch {
  const [l, a, b] = toOklab(rgb);
  return { l, c: Math.hypot(a, b), h: (Math.atan2(b, a) * 180) / Math.PI };
}

const inGamut = (linear: readonly number[]): boolean => linear.every((c) => c >= -1e-7 && c <= 1 + 1e-7);
const toRgb = (linear: readonly number[]): Rgb => linear.map((c) => Math.round(Math.min(255, Math.max(0, fromLinear(Math.min(1, Math.max(0, c))))))) as unknown as Rgb;

/**
 * The color at this lightness and hue with as much of the chroma asked for as sRGB can show. Chroma gives way, lightness and
 * hue never do: that keeps the contrast worked out from the lightness true.
 */
export function fit({ l, c, h }: Lch): Rgb {
  const at = (chroma: number): number[] => {
    const angle = (h * Math.PI) / 180;
    return oklabToLinear(l, chroma * Math.cos(angle), chroma * Math.sin(angle));
  };
  if (inGamut(at(c))) return toRgb(at(c));
  let [low, high] = [0, c];
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2;
    if (inGamut(at(mid))) low = mid;
    else high = mid;
  }
  return toRgb(at(low));
}

/** `#rrggbb`. */
export const hex = (rgb: Rgb): string => `#${rgb.map((c) => c.toString(16).padStart(2, "0")).join("")}`;

/**
 * Reads `#rgb`, `#rrggbb`, `#rrggbbaa` (the alpha is dropped) and `rgb()` / `rgba()` with numbers. Anything else is undefined:
 * the page reads it through a canvas instead.
 */
export function parseColor(text: string): Rgb | undefined {
  const value = text.trim().toLowerCase();
  const short = value.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/);
  if (short) return short.slice(1).map((d) => parseInt(d + d, 16)) as unknown as Rgb;
  const long = value.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})(?:[0-9a-f]{2})?$/);
  if (long) return long.slice(1).map((d) => parseInt(d, 16)) as unknown as Rgb;
  const rgb = value.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*(?:[,/]\s*[\d.]+%?\s*)?\)$/);
  if (rgb) {
    const channels = rgb.slice(1).map(Number);
    if (channels.every((c) => Number.isFinite(c) && c >= 0 && c <= 255)) return channels.map(Math.round) as unknown as Rgb;
  }
  return undefined;
}

/** The two halves of `light-dark(a, b)`, or the one value there is: `[light, dark]`. */
export function halves(value: string): readonly [string, string] {
  const text = value.trim();
  const inner = text.match(/^light-dark\((.*)\)$/s)?.[1];
  if (inner === undefined) return [text, text];
  let depth = 0;
  for (let i = 0; i < inner.length; i++) {
    const char = inner[i];
    if (char === "(") depth++;
    else if (char === ")") depth--;
    else if (char === "," && depth === 0) return [inner.slice(0, i).trim(), inner.slice(i + 1).trim()];
  }
  return [text, text];
}

/** A gray ground or a dark one: which way text has to go to stand out on it. */
const isDark = (ground: Rgb): boolean => luminance(ground) < 0.18;

/** `color` laid over `ground` at `strength`, as the browser lays a translucent color over another: in sRGB. */
export function over(color: Rgb, strength: number, ground: Rgb): Rgb {
  return color.map((c, i) => Math.round(c * strength + ground[i]! * (1 - strength))) as unknown as Rgb;
}

/** The work's color as light on one ground, and how strong it may be there (the light ground gets the quieter one). */
export function glowFor(work: Rgb, ground: Rgb): { readonly color: Rgb; readonly strength: number } {
  const { l, c, h } = toOklch(work);
  const chroma = ({ floor, chroma: most }: { readonly floor: number; readonly chroma: number }): number => Math.min(most, Math.max(c, floor * Math.min(1, c / COLORED)));
  if (isDark(ground)) return { color: fit({ l: Math.min(Math.max(l, DARK_LIGHT.least), DARK_LIGHT.most), c: chroma(DARK_LIGHT), h }), strength: 1 };
  return { color: fit({ l: Math.max(l, LIGHT_LIGHT.least), c: chroma(LIGHT_LIGHT), h }), strength: LIGHT_LIGHT.strength };
}

/**
 * The work's color as text on this ground, also where the light is strongest behind it: the nearest lightness of the same hue
 * that reaches 4.5 to 1 against both. Undefined where no color of the work is left at that lightness (it would be gray), so the
 * house ink stands. Never the accent: nothing here knows the accent.
 */
export function textFor(work: Rgb, ground: Rgb): Rgb | undefined {
  const glow = glowFor(work, ground);
  const behind = [ground, over(glow.color, GLOW_MOST * glow.strength, ground)];
  const reads = (rgb: Rgb): boolean => behind.every((back) => contrast(rgb, back) >= TEXT_CONTRAST);
  const start = toOklch(work);
  const at = (l: number): Rgb => fit({ ...start, l });
  let found: Rgb | undefined;
  if (reads(at(start.l))) found = at(start.l);
  else {
    // away from the ground: lighter on a dark one, darker on a light one, as little as it takes
    const end = isDark(ground) ? 1 : 0;
    if (!reads(at(end))) return undefined;
    let [near, far] = [start.l, end];
    for (let i = 0; i < 30; i++) {
      const mid = (near + far) / 2;
      if (reads(at(mid))) far = mid;
      else near = mid;
    }
    found = at(far);
  }
  return toOklch(found).c < LEAST_CHROMA ? undefined : found;
}

/**
 * The work's color from its pixels (RGBA, as a canvas gives them). Pixels under half opacity are not the work. Each pixel
 * counts by its chroma, less near black and white, in twelve hue families; the heaviest family's mean is the work's color. A
 * work with almost no color in it gives its average. Undefined for nothing at all.
 */
export function pick(pixels: ArrayLike<number>): Rgb | undefined {
  const families = Array.from({ length: 12 }, () => ({ weight: 0, l: 0, a: 0, b: 0 }));
  let seen = 0;
  let total = 0;
  const sum = [0, 0, 0];
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3]! < 128) continue;
    const rgb: Rgb = [pixels[i]!, pixels[i + 1]!, pixels[i + 2]!];
    seen++;
    rgb.forEach((c, at) => (sum[at]! += toLinear(c)));
    const [l, a, b] = toOklab(rgb);
    const chroma = Math.hypot(a, b);
    const weight = chroma * Math.max(0, Math.min(1, l / 0.25, (1 - l) / 0.1));
    if (weight <= 0) continue;
    const hue = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
    const family = families[Math.floor(hue / 30) % 12]!;
    family.weight += weight;
    family.l += l * weight;
    family.a += a * weight;
    family.b += b * weight;
    total += weight;
  }
  if (seen === 0) return undefined;
  if (total / seen < 0.015) return toRgb(sum.map((c) => c / seen));
  const best = families.reduce((one, other) => (other.weight > one.weight ? other : one));
  const [l, a, b] = [best.l / best.weight, best.a / best.weight, best.b / best.weight];
  return fit({ l, c: Math.hypot(a, b), h: (Math.atan2(b, a) * 180) / Math.PI });
}
