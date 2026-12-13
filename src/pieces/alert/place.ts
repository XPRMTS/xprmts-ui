/**
 * How the library's site sets this piece down by itself. 68px high with its answer beside the words, from 320px up; narrower,
 * the answer goes under them and it is 124px high. It keeps the size it has from the first press to the end.
 */
export const place = { width: { least: 224, best: 400 }, shows: "itself", grows: true, ignores: [] } as const;
