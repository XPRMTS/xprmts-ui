/**
 * How the library's site sets this piece down by itself. The button alone is 137px wide; the preset "open" is the dialog in a
 * place of its own.
 */
export const place = { width: { least: 256, best: 340 }, shows: "opener", open: "open", ignores: [] } as const;
