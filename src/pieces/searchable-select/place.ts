/**
 * How the library's site sets this piece down by itself. The field alone is 300px wide at best; the preset "open" is the
 * list standing open under it, in a place of its own. Follows corners, spacing, accent and speed.
 */
export const place = { width: { least: 256, best: 320 }, shows: "opener", open: "open", ignores: [] } as const;
