/**
 * How the library's site sets this piece down by itself. The button alone is 90px wide; the preset "open" is the panel in a
 * place of its own, 316px wide and 168px high. In less it is as wide as its place, and a long value ends in three dots.
 */
export const place = { width: { least: 256, best: 316 }, shows: "opener", open: "open", ignores: [] } as const;
