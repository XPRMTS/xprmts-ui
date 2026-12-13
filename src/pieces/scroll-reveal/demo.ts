import type { Demo } from "../../core/demo.ts";
import { millisecondsOf } from "../../behaviours/springs.ts";
import { times } from "../../tokens/motion.ts";
import { ORDER, putBack, STATE, STEPS, type mount } from "./scroll-reveal.ts";

type Reveal = ReturnType<typeof mount>;

/** The parts this demo has marked, so that putting back takes away only those. */
const SURFACE = "data-xpui-surface";
/** Roots whose surface mark is the demo's own, and goes with it. */
const added = new WeakSet<HTMLElement>();
const marked = new WeakMap<HTMLElement, Set<HTMLElement>>();

const partsOf = ({ root, parts }: Reveal): HTMLElement[] => (parts === "self" ? [root] : ([...root.children] as HTMLElement[]));

/** A time token as the page has it now, so that the page's speed setting counts here too. */
function pace(root: HTMLElement, token: string, fallback: number): number {
  const asked = root.ownerDocument.defaultView?.getComputedStyle(root).getPropertyValue(token) ?? "";
  return millisecondsOf(asked) ?? fallback;
}

export const demo: Demo<Reveal> = {
  answer: { none: "Nothing in it can be used: it answers to the scroll, and a part rises once." },
  /** The light of the scene goes out, then it comes up again in reading order, with the states and the styles the real thing has. */
  async play(copy, { wait }) {
    const { root } = copy;
    const parts = partsOf(copy);
    const mine = new Set(parts);
    marked.set(root, mine);
    // the card on the start page is a surface: while the scene rises it is drawn at most 16px low, whatever the copy was given
    if (!root.hasAttribute(SURFACE)) {
      root.setAttribute(SURFACE, "true");
      added.add(root);
    }
    for (const part of parts) part.setAttribute(STATE, "going");
    await wait(pace(root, "--xpui-time-quick", times.quick) + 20);
    for (const part of parts) part.setAttribute(STATE, "waiting");
    await wait(40); // two frames: the dark has been drawn, so that the rise starts from it
    parts.forEach((part, i) => {
      if (i > 0) part.style.setProperty(ORDER, String(Math.min(i, STEPS)));
      part.setAttribute(STATE, "rising");
    });
    await wait(pace(root, "--xpui-time-reveal", times.reveal) * (1 + STEPS / 12) + 100);
  },
  connect: { none: "It needs no call of yours. Its script marks the parts that start below the screen, and nothing else." },
  rest({ root }) {
    for (const part of marked.get(root) ?? []) putBack(part);
    marked.delete(root);
    if (added.delete(root)) root.removeAttribute(SURFACE);
  },
};
