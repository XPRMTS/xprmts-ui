/**
 * How the library's site sets this piece down by itself. The button alone is 90px wide; the preset "open" is the drawer in a
 * place of its own, 340px high.
 */
export const place = { width: { least: 256, best: 560 }, shows: "opener", open: "open", ignores: [] } as const;
