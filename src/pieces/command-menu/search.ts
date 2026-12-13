/**
 * What a letter is for a search: no capital, no mark on it. One sign comes out for each that goes in, so a place in the one text
 * is a place in the other.
 */
export function fold(text: string): string {
  let plain = "";
  for (const sign of text) {
    const bare = sign.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const lower = sign.toLowerCase();
    plain += bare.length === sign.length ? bare : lower.length === sign.length ? lower : sign;
  }
  return plain;
}

export interface Found {
  /** Higher is better. Only for putting several in order. */
  readonly score: number;
  /** The places in the label that matched, in order. */
  readonly hits: readonly number[];
  /** The words of `extra` without which it would not have been found, as they are written there. */
  readonly also: readonly string[];
}

const isLetter = /[\p{L}\p{N}]/u;
const isStart = (text: string, at: number): boolean => at === 0 || !isLetter.test(text[at - 1]!);

/** Where the word stands in the text: at the start of a word if it can, else anywhere. -1 if it is not there. */
function occurrence(text: string, word: string): number {
  let first = -1;
  for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) {
    if (isStart(text, at)) return at;
    if (first < 0) first = at;
  }
  return first;
}

/** Its letters, one after the other, wherever they are. */
function spread(text: string, word: string): { readonly places: number[]; readonly runs: number } | undefined {
  const places: number[] = [];
  let runs = 0;
  let from = 0;
  for (const sign of word) {
    const at = text.indexOf(sign, from);
    if (at < 0) return undefined;
    if (places.length > 0 && at === places[places.length - 1]! + 1) runs++;
    places.push(at);
    from = at + 1;
  }
  return { places, runs };
}

/**
 * Whether the words of `query` are in `label`, or in `extra` (words that mean the same), and how well. Every word has to be
 * there, in any order. A word that begins a word of the label is better than one inside it, and a label that has them all comes
 * before one that needs `extra`. One word of two letters or more may
 * also be spread over the label, as "hf" over "Hide finished".
 */
export function findIn(query: string, label: string, extra = ""): Found | undefined {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return { score: 0, hits: [], also: [] };
  const text = fold(label);
  const more = extra.split(/\s+/).filter(Boolean);
  const hits = new Set<number>();
  const also = new Set<string>();
  let score = 0;
  for (const word of words) {
    const at = occurrence(text, word);
    const meant = more.find((one) => fold(one).startsWith(word)) ?? more.find((one) => fold(one).includes(word));
    if (at >= 0) {
      score += (isStart(text, at) ? 100 : 60) - Math.min(at, 40) * 0.5;
      for (let i = at; i < at + word.length; i++) hits.add(i);
    } else if (meant !== undefined) {
      also.add(meant);
    } else {
      const far = words.length === 1 && word.length >= 2 ? spread(text, word) : undefined;
      if (!far) return undefined;
      score += 10 + far.runs;
      for (const place of far.places) hits.add(place);
    }
  }
  if (also.size > 0) score = 20 + score * 0.01; // less than any that has them all, also where this one was used last
  return { score: score - text.length * 0.1, also: [...also], hits: [...hits].sort((a, b) => a - b) };
}
