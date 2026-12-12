export type Hex = `#${string}`;

/** A hex colour at part strength: `alpha("#f6f3ee", 0.1)` is `rgb(246 243 238 / 0.1)`. */
export function alpha(hex: Hex, strength: number): string {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return `rgb(${r} ${g} ${b} / ${strength})`;
}
