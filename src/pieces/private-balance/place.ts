/** One card, 176px high at any width and at the page's own spacing. It takes the width it is given, and nothing changes its size while it is used. */
export const place = { width: { least: 256, best: 314 }, shows: "itself", ignores: [] } as const;
