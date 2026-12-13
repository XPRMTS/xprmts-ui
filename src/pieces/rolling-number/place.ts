/** Its width is its digits: 1,284 takes about 115px at 40px, and 205px at 72px. */
export const place = { width: { least: 240, best: 260 }, shows: "itself", ignores: ["corners", "spacing", "accent"] } as const;
