/** Wrapping increases the sample height from 200px at 320px wide to 220px at 200–240px and 261px at 160px. The reveal preserves layout. */
export const place = { width: { least: 200, best: 320 }, shows: "itself", ignores: ["corners", "accent"] } as const;
