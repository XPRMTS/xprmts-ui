/**
 * How the library's site sets this piece down by itself. The button alone is 102px wide; the preset "open" is the menu in a
 * place of its own, 212px wide and 231px high.
 */
export const place = { width: { least: 212, best: 280 }, shows: "opener", open: "open", ignores: [] } as const;
