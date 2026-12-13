/**
 * How the library's site sets this piece down by itself. The button alone is 93px wide; the preset "open" keeps room for a
 * message of two lines in a place of its own under it. A message that needs three is higher than that room.
 */
export const place = { width: { least: 256, best: 340 }, shows: "opener", open: "open", ignores: [] } as const;
