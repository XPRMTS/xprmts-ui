/** The field takes the width it is given. The parts keep their own, and the text field gets the rest: at 256px with the copy button it keeps about 140px. */
export const place = { width: { least: 256, best: 360 }, shows: "itself", ignores: [] } as const;
