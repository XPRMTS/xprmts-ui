/** It stands where the answer will be and keeps the room of its words, also while it is not shown. The line lies below them and takes no room. */
export const place = { width: { least: 120, best: 200 }, shows: "itself", grows: false, ignores: ["corners"] } as const;
