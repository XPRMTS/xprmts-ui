/**
 * How the library's site sets this piece down by itself. Measured at 300, 314 and 340px. It follows corners, spacing,
 * accent and speed while it is mounted. The rooms bring colours of their own, and their button wears them: of the accent only
 * the keyboard's focus ring is left.
 */
export const place = { width: { least: 300, best: 340 }, shows: "itself", ignores: [] } as const;
