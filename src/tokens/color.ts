export type Hex = `#${string}`;

/** A hex colour at part strength: `alpha("#f6f3ee", 0.1)` is `rgb(246 243 238 / 0.1)`. */
export function alpha(hex: Hex, strength: number): string {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return `rgb(${r} ${g} ${b} / ${strength})`;
}

/**
 * One value for a light ground and one for a dark one. The browser picks by the `color-scheme` of the element that uses it,
 * so a dark panel on a light page needs no second set of tokens.
 */
export const onGround = (light: string, dark: string): string => `light-dark(${light}, ${dark})`;
