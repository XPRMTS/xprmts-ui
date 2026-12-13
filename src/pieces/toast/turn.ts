import { millisecondsOf } from "../../behaviours/springs.ts";
import { createTurn, type Ending } from "../../behaviours/turn.ts";
import type { PieceContext } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mount } from "../rolling-number/rolling-number.ts";

/** How the end of a word that grew arrives. The toast has always faded it in; `"edge"` cuts it in along the edge of what gives way. */
const ENDING: Ending = "fade";

/** What is in front of the number, the number, the word after it, and the rest. A number inside a name, a file ending, a decimal, a time or a code is no count. */
const PARTS = /^(.*?)(?<![\p{L}\p{N}_#.,:\/-])(\d+)(?![\p{L}\p{N}_#:\/-]|[.,]\p{N}|\.\p{L})(\s+[\p{L}\p{M}]+)?(.*)$/su;

/** The way a word's end travels is written on the words while it does, and is taken off again: no attribute is left over, not even an empty style. */
const BY = "--xpui-toast-by";
export function unturn(words: HTMLElement): void {
  words.style.removeProperty(BY);
  if (!words.getAttribute("style")) words.removeAttribute("style");
}

/** The rolling number of each message that counts, until that message is gone. */
const numbers = new WeakMap<Element, { destroy(): void }>();

/** The message is gone from the page: its rolling number goes with it. */
export function release(part: Element): void {
  const number = part.querySelector(".xpui-rolling-number");
  if (!number) return;
  numbers.get(number)?.destroy();
  numbers.delete(number);
}

function partsOf(words: string) {
  const [, before, digits, noun = "", rest = ""] = words.match(PARTS) ?? [];
  return before === undefined || digits === undefined ? undefined : { before, digits, noun, rest };
}

/** "2 files archived" after "1 file archived": true where only the number is another one, and at most the word that it counts. */
export function isSameButNumber(old: string, next: string): boolean {
  const [was, is] = [partsOf(old), partsOf(next)];
  return was !== undefined && is !== undefined && was.digits !== is.digits && was.before === is.before && was.rest === is.rest;
}

/**
 * The digits of the number turn, and the word after it where it gets longer: its new end comes up and what follows makes room for
 * that, along the one edge of the shared turn. One of these for the toast, however many messages it shows.
 */
export function createTurnNumber({ root, motion, signal }: Pick<PieceContext<object>, "root" | "motion" | "signal">): (words: HTMLElement, next: string) => void {
  let by = 0; // how far what follows the word has to travel, in px, and which way
  let on: HTMLElement | undefined; // the words that carry it, and only those
  const turn = createTurn({ root, motion, signal }, { property: "--xpui-toast-cut", spring: springs.turn, ending: ENDING, width: () => Math.abs(by) });

  signal.addEventListener("abort", () => on && unturn(on));

  return (words, next) => {
    const page = words.ownerDocument;
    const make = (name: string, text: string): HTMLElement => {
      const one = page.createElement("span");
      one.className = name;
      one.textContent = text;
      return one;
    };
    let number = words.querySelector<HTMLElement>(".xpui-rolling-number");
    if (!number) {
      const { before, digits, noun, rest } = partsOf(words.textContent!)!;
      number = make("xpui-rolling-number", "");
      number.append(make("xpui-rolling-number__said", digits)); // the page's one live region reads the whole sentence
      words.replaceChildren(before, number, make("xpui-toast__noun", noun), make("xpui-toast__rest", rest));
    }
    const copy = mount(number); // the same number again gives the same copy
    numbers.set(number, copy);
    void number.offsetWidth; // the old digits stand there first, or the browser takes the new ones for places that open
    const { digits, noun } = partsOf(next)!;
    copy.set(digits);

    const [counted, rest] = [words.querySelector<HTMLElement>(".xpui-toast__noun")!, words.querySelector<HTMLElement>(".xpui-toast__rest")!];
    const had = counted.textContent!;
    if (had === noun) return;
    const { left } = rest.getBoundingClientRect();
    turn.stop(); // what follows stands in its place again, so that it is measured there
    let same = 0;
    while (same < noun.length && had[same] === noun[same]) same++;
    const end = make("xpui-toast__end", noun.slice(same));
    counted.replaceChildren(noun.slice(0, same), end);
    by = left - rest.getBoundingClientRect().left;
    if (on && on !== words) unturn(on);
    on = words;
    words.style.setProperty(BY, `${by}px`);
    turn.uncover();
    if (ENDING !== "fade") return;
    const style = page.defaultView!.getComputedStyle(words);
    const time = (name: string): number => millisecondsOf(style.getPropertyValue(name)) ?? 0;
    end.animate([{ opacity: 0 }, { opacity: 1 }], { duration: time("--xpui-time-tint"), delay: time("--xpui-time-press"), fill: "backwards", easing: "linear" });
  };
}
