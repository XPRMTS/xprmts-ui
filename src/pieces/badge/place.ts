/** Reserve the widest label to prevent shifts on a state change. Pairs fit at 262px (267px at 125% spacing), or 383px for large badges. */
export const place = { width: { least: 184, best: 280 }, shows: "itself", ignores: [] } as const;
