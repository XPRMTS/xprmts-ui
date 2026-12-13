/**
 * Twelve in six columns: 264px at 24px, 312px at 32px. All of them fill whatever width they get. The icons have no box and no
 * colour of their own and do not move, so they ignore corners, accent and speed. The spacing moves the gaps.
 */
export const place = { width: { least: 280, best: 320 }, shows: "itself", ignores: ["corners", "accent", "speed"] } as const;
