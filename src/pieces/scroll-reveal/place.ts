/**
 * How the library's site sets this piece down by itself. Measured: the small scene it shows is 200px high in a card of 320px and
 * more (18px of padding), 220px at 200 to 240px, where its line takes three lines, and 261px at 160px. Nothing runs over its
 * edge down to 160px. Its size does not change while it rises: only opacity and translate move. It follows spacing and speed.
 * Corners and accent are not its: it draws none.
 */
export const place = { width: { least: 200, best: 320 }, shows: "itself", ignores: ["corners", "accent"] } as const;
