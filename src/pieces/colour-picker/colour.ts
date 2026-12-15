import { contrast, type Color } from "../../behaviours/sky.ts";

/** A colour as the fan has it. `h`: degrees, the place in the fan. `s`: from grey to full, 0 to 100. `l`: from black to white, 0 to 100. */
export interface Ink { readonly h: number; readonly s: number; readonly l: number }
export const clamp = (x: number, max = 100): number => Math.max(0, Math.min(max, x));

/** The fractions are kept until a byte is really written. */
export function channels({ h, s, l }: Ink): Color {
  const a = (s / 100) * Math.min(l, 100 - l) / 100;
  const at = (n: number): number => {
    const k = (n + h / 30) % 12;
    return 255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return [at(0), at(8), at(4)];
}
export const bytes = (ink: Ink): Color => channels(ink).map(Math.round) as unknown as Color;
export const hex = (rgb: Color): string => "#" + rgb.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("");
export const valueOf = (ink: Ink): string => hex(channels(ink));

/** `#1a2b3c`, `1a2b3c` or `#abc`. A grey has no hue of its own and keeps the last one; black and white keep the strength too. */
export function parse(text: string, last: Ink): Ink | undefined {
  const raw = text.trim();
  if (!/^(?:#?[\da-f]{6}|#[\da-f]{3})$/i.test(raw)) return undefined;
  const digits = raw.replace("#", "");
  const n = parseInt(digits.length === 3 ? digits.replace(/./g, "$&$&") : digits, 16);
  const [r, g, b] = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  const [top, low] = [Math.max(r, g, b), Math.min(r, g, b)];
  const [span, l] = [top - low, (top + low) / 2];
  if (!span) return { h: last.h, s: l === 0 || l === 1 ? last.s : 0, l: 100 * l };
  const sector = top === r ? (g - b) / span : top === g ? (b - r) / span + 2 : (r - g) / span + 4;
  return { h: (360 + 60 * sector) % 360, s: (100 * span) / (1 - Math.abs(2 * l - 1)), l: 100 * l };
}

export const READS = 4.5;
export const isDark = (ground: Color): boolean => contrast(ground, [0, 0, 0]) < READS;

/** How light a colour is where it just becomes readable as text on this ground. `exact`: by the bytes that can be copied. */
export function boundary(h: number, s: number, ground: Color, exact = false): number {
  const rising = isDark(ground), rgb = exact ? bytes : channels;
  let low = 0, high = 100;
  for (let i = 0; i < 14; i++) {
    const l = (low + high) / 2;
    if ((contrast(rgb({ h, s, l }), ground) >= READS) === rising) high = l;
    else low = l;
  }
  return rising ? high : low;
}

/** Holds a value at 0 until it is pulled further than `reach`, and has caught up with the hand at twice that. */
export const rest = (x: number, reach: number): number => x * Math.max(0, Math.min(1, Math.abs(x) / reach - 1));
