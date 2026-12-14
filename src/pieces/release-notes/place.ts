/** A board grows when it opens and the boards below give way. The notes stay below the number at every width. */
export const place = { width: { least: 256, best: 720 }, shows: "itself", grows: true, ignores: [] } as const;
