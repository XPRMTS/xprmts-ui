/**
 * How the library's site sets this piece down by itself. Up to 559px wide the picture stands above the words, from 560px beside
 * them. It is as high as its tallest side, and keeps that height whatever happens in it.
 */
export const place = { width: { least: 260, best: 320 }, shows: "itself", ignores: [] } as const;
