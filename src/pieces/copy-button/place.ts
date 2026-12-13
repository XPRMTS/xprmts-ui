/** With the text on show it takes the width it is given, and the text keeps at least 80px. The accent is only in its focus ring. */
export const place = { width: { least: 240, best: 320 }, shows: "itself", ignores: ["accent"] } as const;
