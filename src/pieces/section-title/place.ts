/** A heading in the run of a page: as wide as the column it stands in. It has no corners and no spacing of its own to follow. */
export const place = { width: { least: 256, best: "full" }, shows: "itself", ignores: ["corners"] } as const;
