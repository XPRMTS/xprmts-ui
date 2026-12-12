/**
 * How the library's site sets this piece down by itself. Measured: each badge keeps 121px, the room of its longest word. Two
 * stand side by side from 262px, up to 267px with the spacing at 125%, and below that they stand in one column. Large ones
 * keep 182px, and stand in pairs from 383px: the least is theirs, and normal ones need only 124. Nothing changes its size
 * when a badge changes. It follows corners, spacing, accent and speed while it is mounted.
 */
export const place = { width: { least: 184, best: 280 }, shows: "itself", ignores: [] } as const;
