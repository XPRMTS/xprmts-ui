import { createSprings } from "../../behaviours/springs.ts";
import type { PieceContext } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

export type Word = "ready" | "working" | "done" | "failed";

/**
 * One word at a time, and the next one comes in along an edge: a straight cut that runs across the button, on whole pixels.
 * The old word is on one side of it and the new one on the other, so there is never an empty moment and never two words on
 * each other. A word that is asked for while the edge is running waits for it.
 */
export function createWords(
  { root, motion, signal }: Pick<PieceContext<object>, "root" | "motion" | "signal">,
  words: HTMLElement,
  of: Readonly<Record<Word, HTMLElement>>,
) {
  const page = words.ownerDocument;
  let shown: Word = "ready";
  let busy: { readonly from: Word; readonly to: Word; readonly lo: number; readonly span: number; readonly out: readonly [number, number]; readonly into: readonly [number, number] } | undefined;
  let wanted: Word | undefined;

  const clamp = (n: number, least: number, most: number): number => Math.min(most, Math.max(least, n));

  /** Left and right of an element's box, and of its letters, in the words' own pixels. The button is a little smaller while it is pressed. */
  function measure(name: Word) {
    const element = of[name];
    const scale = words.getBoundingClientRect().width / words.offsetWidth || 1;
    const origin = words.getBoundingClientRect().left;
    const box = element.getBoundingClientRect();
    const range = page.createRange?.();
    range?.selectNodeContents(element);
    const ink = range?.getBoundingClientRect();
    const rel = (x: number): number => (x - origin) / scale;
    return { box: [rel(box.left), rel(box.right)] as const, ink: ink?.width ? ([rel(ink.left), rel(ink.right)] as const) : ([rel(box.left), rel(box.right)] as const) };
  }

  function clear(name: Word): void {
    of[name].style.removeProperty("clip-path");
    of[name].style.removeProperty("visibility");
  }

  function end(): void {
    if (!busy) return;
    const { from, to } = busy;
    busy = undefined;
    clear(from);
    clear(to);
    shown = to;
    words.setAttribute("data-xpui-word", to);
    const next = wanted;
    wanted = undefined;
    if (next && next !== shown) begin(next);
  }

  const moves = createSprings({ root, motion, signal }, { edge: 0 }, ({ edge }) => {
    if (!busy) return;
    const { from, to, lo, span, out, into } = busy;
    const at = Math.round(lo + Math.min(edge, span));
    // Left of the edge is the new word, right of it the old one.
    of[to].style.setProperty("clip-path", `inset(-6px ${clamp(into[1] - at, 0, into[1] - into[0])}px -6px 0)`);
    of[from].style.setProperty("clip-path", `inset(-6px 0 -6px ${clamp(at - out[0], 0, out[1] - out[0])}px)`);
    if (edge >= span - 0.5) end();
  });

  function begin(next: Word): void {
    const [old, now] = [measure(shown), measure(next)];
    const lo = Math.min(old.ink[0], now.ink[0]);
    const span = Math.max(old.ink[1], now.ink[1]) - lo;
    if (!(span > 1) || motion.reduced) {
      words.setAttribute("data-xpui-word", next);
      shown = next;
      return;
    }
    busy = { from: shown, to: next, lo, span, out: old.box, into: now.box };
    of[shown].style.setProperty("visibility", "visible");
    of[next].style.setProperty("visibility", "visible");
    moves.set({ edge: 0 });
    moves.to({ edge: span }, springs.turn, { edge: 1 });
  }

  function show(next: Word): void {
    if (signal.aborted) return;
    if (busy) {
      wanted = next === busy.to ? undefined : next;
      return;
    }
    if (next !== shown) begin(next);
  }

  signal.addEventListener("abort", () => {
    if (busy) {
      clear(busy.from);
      clear(busy.to);
      busy = undefined;
    }
  });
  return { show };
}
