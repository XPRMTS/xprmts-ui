/** A board grows when it opens and the boards below give way. From 640 px of its own width the notes stand beside the number. */
export const place = { width: { least: 256, best: 720 }, shows: "itself", grows: true, ignores: [] } as const;
