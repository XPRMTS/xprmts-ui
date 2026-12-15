/** From 560px every column stands beside the others. Below that a row opens, and the table grows with it. */
export const place = { width: { least: 240, best: "full" }, shows: "itself", grows: true, ignores: [] } as const;
