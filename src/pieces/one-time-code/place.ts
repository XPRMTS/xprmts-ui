/**
 * How the library's site sets this piece down by itself. Six places are 290px wide, and the places get narrower where the
 * room is less, down to 256. It follows corners, spacing, accent and speed.
 */
export const place = { width: { least: 256, best: 320 }, shows: "itself", ignores: [] } as const;
