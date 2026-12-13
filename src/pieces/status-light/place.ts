/** Small it is as wide as its longest word, 70px. Large it needs 224px, with the room for its glow. */
export const place = { width: { least: 224, best: 240 }, shows: "itself", ignores: ["corners", "accent"] } as const;
