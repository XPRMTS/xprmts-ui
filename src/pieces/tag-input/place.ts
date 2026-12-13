/**
 * How the library's site sets this piece down by itself. One row of tags is 48px high, and more rows make it taller by 40px
 * each: the room below it for a sentence is kept, so nothing under it moves when one comes. Follows corners, spacing, accent and
 * speed.
 */
export const place = { width: { least: 256, best: 420 }, shows: "itself", ignores: [] } as const;
