/** Our own sample rows, 1 to 40: a piece of digital collage each. Not shipped. */
const titles = ["Torn paper harbor", "Blue ledger page", "Cut-out lantern", "Halftone moth", "Scissor-cut hills", "Stamped postcard", "Folded map sky", "Glued window"];
const layers = ["scanned paper", "halftone dots", "film grain", "cut vector", "painted texture"];

/** How many a page shows at first, and how many each press brings. */
export const BATCH = 8;

export const sample = (n: number): { readonly title: string; readonly line: string } => ({
  title: titles[(n - 1) % titles.length]!,
  line: `Study ${n}, ${layers[Math.floor((n - 1) / titles.length) % layers.length]}`,
});
