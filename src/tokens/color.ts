export type Hex = `#${string}`;

/** A hex colour at part strength: `alpha("#f6f3ee", 0.1)` is `rgb(246 243 238 / 0.1)`. */
export function alpha(hex: Hex, strength: number): string {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return `rgb(${r} ${g} ${b} / ${strength})`;
}

/**
 * Everything that says `light-dark()` stands inside this. A build tool that writes CSS for older browsers, as Next.js does,
 * turns the function into something that loses our colours, and leaves it alone where the stylesheet asks for it by name.
 */
export const KNOWS_GROUNDS = "@supports (color: light-dark(red, red))";

/**
 * One value for a light ground and one for a dark one. The browser picks by the `color-scheme` of the element that uses it,
 * so a dark panel on a light page needs no second set of tokens.
 */
export const onGround = (light: string, dark: string): string => `light-dark(${light}, ${dark})`;

/** The light half of what `onGround` made. */
export const onLight = (value: string): string => value.match(/^light-dark\((.+), .+\)$/)?.[1] ?? value;
