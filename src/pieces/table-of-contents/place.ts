/** Long headings wrap, so it works from the narrowest column. It has no corners: its slice is a straight line. */
export const place = { width: { least: 200, best: 280 }, shows: "itself", ignores: ["corners"] } as const;
