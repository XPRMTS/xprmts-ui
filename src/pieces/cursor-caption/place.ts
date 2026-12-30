/** At 200px the first two items still fit side by side. The sample uses fixed gaps. */
export const place = { width: { least: 200, best: 330 }, shows: "itself", ignores: ["spacing"] } as const;
