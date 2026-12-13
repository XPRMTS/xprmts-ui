const FINISHES = ["Cast", "Cold press", "Hot press", "Laid", "Matte", "Rough", "Satin", "Smooth", "Toothy", "Wove"] as const;
const FIBRES = ["Bamboo", "Banana", "Cotton rag", "Flax", "Hemp", "Jute", "Kozo", "Linen", "Mulberry", "Sugar cane"] as const;
const WEIGHTS = [90, 120, 160, 200, 300] as const;

/** Papers of our own making, none of them a real maker's, in the order of the alphabet. 500 of them in all, and `count` of those, spread out. */
export function papers(count: number): string[] {
  const all = FINISHES.flatMap((finish) => FIBRES.flatMap((fibre) => WEIGHTS.map((gsm) => `${finish} ${fibre}, ${gsm} gsm`))).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const every = Math.max(1, Math.floor(all.length / count));
  return all.filter((_, i) => i % every === 0).slice(0, count);
}
