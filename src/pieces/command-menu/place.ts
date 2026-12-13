/**
 * How the library's site sets this piece down by itself. The button alone is about 230px wide; the preset "open" is the menu in
 * a place of its own, as wide as its width says.
 */
export const place = { width: { least: 280, best: 400 }, shows: "opener", open: "open", ignores: [] } as const;
