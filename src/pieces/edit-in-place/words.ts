/** One line, as it is kept: runs of spaces and any line break become one space, and nothing stands at either end. */
export const clean = (text: string): string => text.replace(/\s+/g, " ").trim();

/** What leaving or Enter finds in the field. */
export type Verdict = "empty" | "same" | "new";
export const verdict = (typed: string, was: string): Verdict => {
  const words = clean(typed);
  return words === "" ? "empty" : words === clean(was) ? "same" : "new";
};

/**
 * Where a press at `x` puts the marker: the gap between two letters that is nearest. `widths[i]` is how wide the first `i`
 * letters are, so there is one more of them than letters. Nothing to measure is the end.
 */
export function gapAt(widths: readonly number[], x: number): number {
  let best = Math.max(0, widths.length - 1);
  let nearest = Infinity;
  for (const [i, width] of widths.entries()) {
    const away = Math.abs(width - x);
    if (away < nearest) [best, nearest] = [i, away];
  }
  return best;
}
