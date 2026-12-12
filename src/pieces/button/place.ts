/**
 * How the library's site sets this piece down by itself. Measured: the default example is 133px wide, and 143px with
 * the spacing at 125%. It follows corners, spacing, accent and speed while it is mounted.
 */
export const place = { width: { least: 144, best: 200 }, shows: "itself", ignores: [] } as const;
