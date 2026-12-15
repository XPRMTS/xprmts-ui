/** Reads an address, finds its first part that no page has, and the page it was probably meant to be. */
const decode = (word: string): string => {
  try {
    return decodeURIComponent(word);
  } catch {
    return word; // a half-typed escape is still text
  }
};

const partsOf = (address: string): string[] =>
  address.split(/[?#]/, 1)[0]!.split("/").filter(Boolean).map(decode);

/** What has to happen to a letter: it stays, changes places with the next one, falls out, or comes in. */
export type Step = readonly [kind: "stay" | "trade" | "out" | "in", letter: string];
const most = 2;

/** The fewest steps from one spelling to the other, or nothing where it takes more than two. Two letters that trade places are one step. */
export function steps(from: string, to: string): { readonly cost: number; readonly all: readonly Step[] } | undefined {
  const a = Array.from(from);
  const b = Array.from(to);
  if (a.length > 64 || b.length > 64 || Math.abs(a.length - b.length) > most) return undefined;
  const cost = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i && j ? 0 : i + j));
  const traded = (i: number, j: number) => i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] && a[i - 1] !== a[i - 2];
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    const way = [cost[i - 1]![j]! + 1, cost[i]![j - 1]! + 1, cost[i - 1]![j - 1]! + Number(a[i - 1] !== b[j - 1])];
    if (traded(i, j)) way.push(cost[i - 2]![j - 2]! + 1);
    cost[i]![j] = Math.min(...way);
  }
  if (cost[a.length]![b.length]! > most) return undefined;
  const all: Step[] = [];
  for (let i = a.length, j = b.length; i || j;) {
    const here = cost[i]![j]!;
    if (i && j && a[i - 1] === b[j - 1] && here === cost[i - 1]![j - 1]) all.push(["stay", a[--i]!]), j--;
    else if (traded(i, j) && here === cost[i - 2]![j - 2]! + 1) all.push(["trade", a[i - 1]!], ["trade", a[i - 2]!]), i -= 2, j -= 2;
    else if (i && j && here === cost[i - 1]![j - 1]! + 1) all.push(["in", b[--j]!], ["out", a[--i]!]);
    else if (i && here === cost[i - 1]![j]! + 1) all.push(["out", a[--i]!]);
    else all.push(["in", b[--j]!]);
  }
  return { cost: cost[a.length]![b.length]!, all: all.reverse() };
}

const letters = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export function shorten(word: string): string {
  if (word.length <= 13) return word;
  const ends = word.length > 256 ? word.slice(0, 96) + "…" + word.slice(-96) : word;
  const units = Array.from(letters.segment(ends), ({ segment }) => segment);
  return units.length <= 13 ? ends : [...units.slice(0, 6), "…", ...units.slice(-6)].join("");
}

export function findPage(address: string, paths: readonly string[]) {
  const parts = partsOf(address);
  // Only a path provided by the page can become a link. Never build one out of what was typed.
  let fitting = paths.filter((path) => /^\/(?!\/)/.test(path) && !/[\\?#\u0000-\u001f]/.test(path))
    .map((href) => ({ href, words: partsOf(href) }));
  let best = most + 1;
  let href = "/";
  let correction = "";
  let loose = parts.length - 1;
  for (const [index, word] of parts.entries()) {
    const next = fitting.filter(({ words }) => words[index] === word);
    if (next.length) {
      fitting = next;
      continue;
    }
    loose = index;
    for (const page of fitting) {
      if (page.words.length !== parts.length || page.words.some((part, i) => i > index && part !== parts[i])) continue;
      const candidate = page.words[index]!;
      const score = steps(word, candidate)?.cost ?? Infinity;
      if (score < best) {
        best = score;
        href = page.href;
        correction = candidate;
      }
    }
    break;
  }
  return { parts, loose, correction, href, label: correction ? `Did you mean ${correction}?` : "Go to the start page" };
}

export type Found = ReturnType<typeof findPage>;
