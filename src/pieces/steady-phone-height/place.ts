/**
 * A section is as wide as the page gives it and as tall as a screen, so it takes a whole block. It has no corners, no spacing,
 * no accent and no movement of its own. The start page card follows the corners and the accent; its cut stays as it is.
 */
export const place = { width: { least: 120, best: "full" }, shows: "itself", ignores: ["spacing"] } as const;
