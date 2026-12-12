/**
 * How the library's site sets this piece down by itself. Measured: the sentence of the default example is 447px long on one
 * line, two lines from 240px, three from 160px. By design a link takes no corner from the page and keeps no distance, so it
 * follows accent and speed only.
 */
export const place = { width: { least: 200, best: 320 }, shows: "itself", ignores: ["corners", "spacing"] } as const;
