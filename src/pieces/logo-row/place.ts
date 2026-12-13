/** As wide as its room: places of at least 104 px, as many to a line as fit. Each is as tall as the one before and after a hand. */
export const place = { width: { least: 256, best: 336 }, shows: "itself", ignores: ["accent"] } as const;
