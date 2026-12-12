/**
 * How the library's site sets this piece down by itself. Measured: the default example is 106px wide, and up to 116px with
 * the spacing at 125%. It follows corners, spacing, accent and speed while it is mounted.
 */
export const place = { width: { least: 120, best: 200 }, shows: "itself", ignores: [] } as const;
