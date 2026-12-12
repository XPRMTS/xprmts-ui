/**
 * How the library's site sets this piece down by itself. Measured at 300, 314 and 340px. It follows corners, spacing,
 * accent and speed while it is mounted, until someone chooses a colour in it: then that colour is its accent.
 */
export const place = { width: { least: 300, best: 340 }, shows: "itself", ignores: [] } as const;
