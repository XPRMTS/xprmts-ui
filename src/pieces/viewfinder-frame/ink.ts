/** What a UI edge must show against the ground it stands on. */
export const LEAST_CONTRAST = 3;

export type Rgb = readonly [number, number, number];
export interface Color {
  readonly rgb: Rgb;
  readonly alpha: number;
}

const NUMBER = String.raw`(-?\d*\.?\d+(?:e[+-]?\d+)?)(%?)`;
/** rgb(1, 2, 3), rgba(1, 2, 3, .5), rgb(1 2 3 / 50%): the way a browser writes a color it has worked out. Any other form is not read. */
const FORM = new RegExp(String.raw`^rgba?\(\s*${NUMBER}\s*[,\s]\s*${NUMBER}\s*[,\s]\s*${NUMBER}\s*(?:[,/]\s*${NUMBER}\s*)?\)$`, "i");

/** color(srgb 0.1 0.2 0.3 / 0.5): how a browser writes a mix it has worked out in another space. The name is any: the browser's is the only one that gets here. */
const SRGB = new RegExp(String.raw`^[a-z]+\(\s*srgb\s+${NUMBER}\s+${NUMBER}\s+${NUMBER}\s*(?:/\s*${NUMBER}\s*)?\)$`, "i");

/** A color as a browser reports it, or nothing when it is one this does not read (lab, oklch and the others). */
export function read(asked: string | undefined): Color | undefined {
  const text = (asked ?? "").trim();
  const srgb = text.match(SRGB);
  if (srgb) {
    // a number is 0 to 1 here, and a percentage is of 1
    const unit = (at: number): number => Number(srgb[at]) / (srgb[at + 1] ? 100 : 1);
    const rgb = [1, 3, 5].map((at) => Math.min(255, Math.max(0, unit(at) * 255))) as unknown as Rgb;
    const alpha = srgb[7] === undefined ? 1 : Math.min(1, Math.max(0, unit(7)));
    return rgb.every(Number.isFinite) && Number.isFinite(alpha) ? { rgb, alpha } : undefined;
  }
  const found = text.match(FORM);
  if (!found) return undefined;
  const part = (at: number): number => Number(found[at]) / (found[at + 1] ? 100 : 1);
  const channel = (at: number): number => (found[at + 1] ? part(at) * 255 : Number(found[at]));
  const rgb = [1, 3, 5].map((at) => Math.min(255, Math.max(0, channel(at)))) as unknown as Rgb;
  const alpha = found[7] === undefined ? 1 : Math.min(1, Math.max(0, part(7)));
  return rgb.every(Number.isFinite) && Number.isFinite(alpha) ? { rgb, alpha } : undefined;
}

/** `front` as it looks lying on a solid `back`. */
export const lie = (front: Color, back: Rgb): Rgb => front.rgb.map((channel, i) => channel * front.alpha + back[i]! * (1 - front.alpha)) as unknown as Rgb;

const light = (rgb: Rgb): number => {
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast of two solid colors. */
export function contrast(a: Rgb, b: Rgb): number {
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

/**
 * What the marks are drawn in: the subject's own text color, so that they are never brighter than the words they frame,
 * unless that is under 3:1 against the ground (as for any UI edge), and then nothing, which is the ink of the page's text.
 * `ground` is solid, and a color with some see-through in it is judged as it lies on it.
 */
export function inkOf(own: string | undefined, ground: Rgb): string | undefined {
  const words = read(own);
  return words && contrast(lie(words, ground), ground) >= LEAST_CONTRAST ? own : undefined;
}
