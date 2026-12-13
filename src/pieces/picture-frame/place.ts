/** As wide as its room, and the shape makes the height. Nothing moves once the picture is there. */
export const place = { width: { least: 200, best: 320 }, shows: "itself", ignores: ["accent", "speed"] } as const;
