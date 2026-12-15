/**
 * In its box it takes the box's room and adds none: the light lies behind what is there, inside the box's edge. The card is
 * 188px high and as wide as its place. It has no accent (the color is the work's), no spacing of its own, and its one change
 * runs on the ambient time, which the page's speed does not set.
 */
export const place = { width: { least: 200, best: 360 }, shows: "itself", ignores: ["accent", "speed"] } as const;
