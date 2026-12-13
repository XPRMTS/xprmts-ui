import { createMount } from "../../core/runtime/index.ts";
import { mountButtons } from "../button/inside.ts";
import { lettersOf, sharedLetters } from "./letters.ts";

export const defaults = {};

interface Letter {
  readonly sign: string;
  readonly element: HTMLElement;
}

/**
 * A short line that changes in place. At rest it is plain text. While it changes, its letters lie over it one by one: the ones
 * that both lines have glide to their new place, and only the others go and come. Changed again on the way, each letter goes on
 * from where it is.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const word = root.querySelector<HTMLElement>(".xpui-changing-label__word")!;
  const line = root.querySelector<HTMLElement>(".xpui-changing-label__line")!;
  const said = root.querySelector<HTMLElement>(".xpui-changing-label__said");
  const page = root.ownerDocument;

  let letters: Letter[] = []; // the ones that stay, in their order, while it changes
  let over: HTMLElement | undefined;
  let run = 0;

  /** How large the page shows the line: under a press, say, a little smaller. From the exact width, which `offsetWidth` rounds. */
  function scaleOf(): number {
    const exact = parseFloat(page.defaultView?.getComputedStyle(word).width ?? "");
    return word.getBoundingClientRect().width / (exact || word.offsetWidth) || 1;
  }
  /** Where each letter stands in the plain text, from the line's left edge and in its own pixels: there the letters are laid. */
  function places(signs: readonly string[]): number[] {
    const text = word.firstChild;
    if (!text) return [];
    const { left } = line.getBoundingClientRect();
    const scale = scaleOf();
    const range = page.createRange();
    let at = 0;
    return signs.map((sign) => {
      range.setStart(text, at);
      range.setEnd(text, (at += sign.length));
      return (range.getBoundingClientRect().left - left) / scale;
    });
  }
  function make(sign: string, x: number): Letter {
    const element = page.createElement("span");
    element.className = "xpui-changing-label__letter";
    element.textContent = sign;
    element.style.setProperty("--xpui-changing-label-x", `${x}px`);
    over!.append(element);
    return { sign, element };
  }

  function rest(): void {
    run++;
    over?.remove();
    over = undefined;
    letters = [];
    root.removeAttribute("data-xpui-moves");
  }

  function set(next: string): void {
    if (signal.aborted || next === word.textContent) return;
    if (said) said.textContent = next;
    if (motion.reduced || !word.offsetWidth) {
      rest();
      word.textContent = next;
      return;
    }
    if (!over) {
      over = page.createElement("span");
      over.className = "xpui-changing-label__over";
      over.setAttribute("aria-hidden", "true");
      const signs = lettersOf(word.textContent ?? "");
      const at = places(signs);
      letters = signs.map((sign, i) => make(sign, at[i]!));
    }
    const before = line.getBoundingClientRect().left;
    word.textContent = next;
    const shift = (before - line.getBoundingClientRect().left) / scaleOf(); // it has grown for words that nobody named before
    const signs = lettersOf(next);
    const at = places(signs);

    const goOn = new Map(sharedLetters(letters.map(({ sign }) => sign), signs).map(([from, to]) => [to, letters[from]!]));
    const stays = new Set(goOn.values());
    for (const { element } of letters.filter((letter) => !stays.has(letter))) element.setAttribute("data-xpui-gone", "");
    let order = 0;
    const come: Letter[] = [];
    letters = signs.map((sign, i) => {
      const letter = goOn.get(i);
      if (letter) return letter;
      const made = make(sign, at[i]!);
      made.element.setAttribute("data-xpui-comes", "");
      made.element.style.setProperty("--xpui-changing-label-order", String(order++));
      come.push(made);
      return made;
    });

    // from where they stood on the page, whatever the new line has moved
    word.after(over);
    over.style.setProperty("--xpui-changing-label-shift", `${shift}px`);
    root.setAttribute("data-xpui-moves", "from");
    void over.offsetWidth;
    root.setAttribute("data-xpui-moves", "to");
    over.style.setProperty("--xpui-changing-label-shift", "0px");
    letters.forEach(({ element }, i) => element.style.setProperty("--xpui-changing-label-x", `${at[i]}px`));
    for (const { element } of come) element.removeAttribute("data-xpui-comes");

    const mine = ++run;
    const moving = over.getAnimations({ subtree: true }).map(({ finished }) => finished);
    void Promise.allSettled(moving).then(() => void (mine === run && rest()));
  }

  mountButtons(root, signal);
  signal.addEventListener("abort", rest);

  return {
    /** Says this from now on. The same words again do nothing. */
    set,
    /** What it says. */
    text: (): string => word.textContent ?? "",
  };
});
