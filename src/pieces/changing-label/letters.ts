/** Which letter of `was` goes on as which letter of `next`: the most that can, in their order. Pairs of places. */
export function sharedLetters(was: readonly string[], next: readonly string[]): [from: number, to: number][] {
  // how many the rests from here have in common
  const common = Array.from({ length: was.length + 1 }, () => new Array<number>(next.length + 1).fill(0));
  for (let i = was.length - 1; i >= 0; i--) {
    for (let j = next.length - 1; j >= 0; j--) common[i]![j] = was[i] === next[j] ? common[i + 1]![j + 1]! + 1 : Math.max(common[i + 1]![j]!, common[i]![j + 1]!);
  }
  const pairs: [number, number][] = [];
  for (let i = 0, j = 0; i < was.length && j < next.length; ) {
    if (was[i] === next[j]) pairs.push([i++, j++]);
    else if (common[i + 1]![j]! >= common[i]![j + 1]!) i++;
    else j++;
  }
  return pairs;
}

/** Letters that are joined in writing can't be taken apart: there the whole word is one. */
const JOINED = /[\p{Script=Arabic}\p{Script=Syriac}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Thai}\p{Script=Mongolian}]/u;

/** What a reader sees as one letter each, also an emoji of several signs. */
export const lettersOf = (text: string): string[] => Array.from(new Intl.Segmenter(undefined, { granularity: JOINED.test(text) ? "word" : "grapheme" }).segment(text), ({ segment }) => segment);
