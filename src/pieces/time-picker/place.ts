/**
 * How the library's site sets this piece down by itself. Made for 314px, and right from 256. It keeps its height whatever
 * is picked, typed or said, and follows corners, spacing, accent and speed while it is mounted.
 */
export const place = { width: { least: 256, best: 314 }, shows: "itself", ignores: [] } as const;
