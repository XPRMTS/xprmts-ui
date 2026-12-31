import { shorten, steps, type Found, type Step } from "./address.ts";

export const prefix = "xpui-page-not-found__";
type Span<T> = (name: string, kind: string, ...inside: (string | T)[]) => T;

/** Both wordings lie in one place, so the button keeps its size when the question is answered. */
export function question<T>({ label, correction }: Found, span: Span<T>): string | T {
  if (!correction) return label;
  const name = () => span("word", "", shorten(correction));
  return span("says", "ask", span("ask", "", "Did you mean ", name(), "?"), span("open", "", "Open ", name()));
}

/** About how wide a word is, in its own size. It fills the sign before any script has run. */
const widths: [RegExp, number][] = [[/[iljtfrI.,'’|!:;()-]/, 0.36], [/[mwMW\u2014@%…]/, 0.92], [/[A-Z\d]/, 0.68], [/[ -ɏ]/, 0.57]];
const wide = (word: string) => Array.from(word).reduce((sum, c) => sum + (widths.find(([of]) => of.test(c))?.[1] ?? 1), 0);

/** Letters that stand alone can hang alone. Joined scripts, long words and a word without a suggestion hang as one. */
function lettersOf(word: string, right: string): readonly Step[] | undefined {
  return Math.max(word.length, right.length) <= 20 && /^[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\d._~-]+$/u.test(word + right)
    ? steps(word.normalize(), right.normalize())?.all : undefined;
}

/** The word as it was typed, and over it, unseen, the same word spelled right: that is where each letter goes. */
export function wordOf<T>(word: string, right: string, span: Span<T>): T[] {
  const all = right ? lettersOf(word, right) : undefined;
  if (!all) {
    const [a, b] = [shorten(word), shorten(right)];
    return [span("row", "", span("slot", "", span("glyph", right ? "whole" : "lost", right ? span("turn", "", span("before", "", a), span("after", "", b)) : a)))];
  }
  // a missing letter leaves nothing to hang: the one behind it has come loose, or the one before it at the end of the word
  const now = all.filter(([kind]) => kind !== "in").map(([kind, c]): [string, string] => [kind, c]);
  if (now.every(([kind]) => kind === "stay")) {
    const at = all.findIndex(([kind]) => kind === "in");
    now[Math.min(at, now.length - 1)]![0] = "loose";
  }
  const then = all.filter(([kind]) => kind !== "out").map(([kind, c]): [string, string] => [kind, c]);
  const trade = (list: [string, string][]) => list.forEach(([kind], i) => {
    if (kind === "trade" && list[i + 1]?.[0] === "trade") [list[i]![0], list[i + 1]![0]] = ["first", "second"];
  });
  trade(now);
  for (let i = 0; i < then.length; i++) if (then[i]![0] === "trade") [then[i], then[i + 1]] = [["second", then[i + 1]![1]], ["first", then[i]![1]]], i++;
  const row = (name: string, list: [string, string][]) => span("row", name, ...list.map(([kind, c]) => span("slot", kind, span("glyph", kind, c))));
  return [row("now", now), row("right", then)];
}

/** The part that leads nowhere stands large on the sign, the rest of the address small above and below it. */
export function signOf<T>({ parts, loose, correction }: Found, span: Span<T>) {
  const word = parts[loose] ?? "/";
  const few = (list: string[]) => (list.length > 4 ? [...list.slice(0, 2), "…", ...list.slice(-2)] : list).map(shorten);
  const before = few(parts.slice(0, loose)).map((part) => part + " / ").join("");
  const after = few(parts.slice(loose + 1)).map((part) => " / " + part).join("");
  const em = Math.max(wide(shorten(word)), wide(shorten(correction)), lettersOf(word, correction) ? Math.max(wide(word), wide(correction)) : 0);
  const room = 0.1 * (lettersOf(word, correction)?.filter(([kind]) => kind === "trade" || kind === "out").length || 1); // beside the loose ones
  return { before: before.trim(), after: after.trim(), em: (em + room).toFixed(2), word: wordOf(word, correction, span) };
}

/** Write another address onto the sign. The link keeps its focus and its own button behaviour. */
export function write(root: HTMLElement, found: Found): void {
  const span: Span<HTMLElement> = (name, kind, ...inside) => {
    const node = root.ownerDocument.createElement("span");
    node.className = prefix + name;
    if (kind) node.setAttribute("data-xpui-kind", kind);
    node.append(...inside);
    return node;
  };
  const part = (name: string) => root.querySelector<HTMLElement>(`.${prefix}${name}`)!;
  const sign = signOf(found, span);
  part("read").textContent = found.parts.join(" / ") || "/";
  part("above").textContent = sign.before;
  part("below").textContent = sign.after;
  part("large").style.setProperty("--xpui-page-not-found-em", sign.em);
  part("large").replaceChildren(...sign.word);
  const link = part("suggest");
  for (const words of link.querySelectorAll(".xpui-button__label")) words.replaceChildren(question(found, span));
  link.setAttribute("aria-label", found.label);
  link.setAttribute("href", found.href);
}
