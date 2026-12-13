/**
 * How the library's site sets this piece down by itself. The sample is 330px wide at its widest. Below that its four things
 * wrap, and from 200px the first two still stand side by side, with the tag beside the picture. Nothing about it changes its size.
 * It follows corners, accent and speed while it is mounted; the spacing does not change it, the gaps in the sample are its own.
 */
export const place = { width: { least: 200, best: 330 }, shows: "itself", ignores: ["spacing"] } as const;
