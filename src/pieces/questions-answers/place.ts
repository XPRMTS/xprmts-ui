/** Narrow, the answer opens under its question, so the piece grows by it; from 640px of its own width the answers stand on a stage of one height beside the list. In a 352px card with four questions and one four-line answer open it is about 330px high. */
export const place = { width: { least: 256, best: 352 }, grows: true, shows: "itself", ignores: [] } as const;
