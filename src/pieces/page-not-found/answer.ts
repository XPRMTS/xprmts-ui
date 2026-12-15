import { everyFrame } from "../../core/runtime/index.ts";
import type { mount } from "../button/button.ts";
import { prefix } from "./markup.ts";

export type Says = "ask" | "open";

/** What the button and the sentence above it say: the question, or the next step. Both wordings are in the markup. */
export function answers(root: HTMLElement, link: HTMLElement, button: ReturnType<typeof mount>, signal: AbortSignal) {
  let turn = 0;
  const wordings = () => link.querySelectorAll<HTMLElement>(`.${prefix}says`);

  function say(says: Says): void {
    const all = wordings();
    if (!all.length) return; // no suggestion, so nothing to answer
    for (const one of all) one.setAttribute("data-xpui-kind", says);
    link.setAttribute("aria-label", all[0]!.querySelector(`.${prefix}${says}`)!.textContent!);
    root.querySelector(`.${prefix}before`)!.setAttribute("aria-hidden", String(says === "open"));
    root.querySelector(`.${prefix}after`)!.setAttribute("aria-hidden", String(says === "ask"));
  }

  return {
    /** At once, with nothing to see on the way. */
    set(says: Says): void {
      turn++;
      say(says);
      button.reset();
    },
    /** The colour at the button's end runs across it with the new words on it, and goes back once they lie under it too. */
    to(says: Says): void {
      const mine = ++turn;
      button.done();
      link.removeAttribute("aria-disabled"); // it has only been pressed, and the pointer or the keyboard is still on it
      wordings()[1]?.setAttribute("data-xpui-kind", says);
      const under = (): boolean => {
        if (mine !== turn) return false;
        if (Number(link.style.getPropertyValue("--xpui-button-share")) < 0.985) return true; // its last pixels take as long as all the others
        say(says);
        button.reset();
        return false;
      };
      if (under()) everyFrame(under, signal);
    },
  };
}
