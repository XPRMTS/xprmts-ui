import { type Arrival, watchArrival } from "../../behaviours/arrival.ts";
import { millisecondsOf } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { times } from "../../tokens/motion.ts";

/** `parts`: `"children"` (each child of the root rises on its own) or `"self"` (the root is one part). */
export const defaults = { parts: "children" };

/** Parts that arrive together follow each other a twelfth of `time-reveal` apart, at most this many steps. */
export const STEPS = 4;
/** What the attribute on a part says. No attribute is a part as the page wrote it. */
export const STATE = "data-xpui-reveal";
export const ORDER = "--xpui-scroll-reveal-order";

type Phase = "waiting" | "rising";

/**
 * Back to exactly what the page wrote: no attribute and no property of ours. A rise that is still running would go on to its end
 * by itself after that, so it is ended first: what is asked for "at once" is there at once.
 */
export function putBack(part: HTMLElement): void {
  for (const run of part.getAnimations?.() ?? []) {
    const { transitionProperty } = run as Animation & { transitionProperty?: string };
    if (transitionProperty === "opacity" || transitionProperty === "translate") run.cancel();
  }
  part.removeAttribute(STATE);
  part.style.removeProperty(ORDER);
  if (part.getAttribute("style") === "") part.removeAttribute("style");
}

/**
 * Dims the parts that lie wholly below the screen and lets each one rise once, when it comes in at the bottom. Nothing is
 * tied to the scroll: two observers say where a part is, one attribute is set, and the browser's own transitions run by time.
 * A page that never runs this, or runs it late, is as written.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  /** Where the parts are: each child, or the root itself. */
  const parts = options.parts === "self" ? "self" : "children";
  const view = root.ownerDocument.defaultView;
  if (!view?.IntersectionObserver) return { parts };

  /** The parts that are dim now: waiting for their place, or rising to it. */
  const phases = new Map<HTMLElement, Phase>();
  const settling = new Map<HTMLElement, ReturnType<typeof setTimeout>>();

  // When a part arrives is the behaviour's rule, the same for everything on a page that shows itself as it is reached. What it
  // looks like is here.
  const arrival = watchArrival(view, signal, {
    motion,
    wait(part) {
      phases.set(part, "waiting");
      part.setAttribute(STATE, "waiting");
    },
    arrive: (arriving) => rise(arriving),
    // also for a part that `arrive` has just started to rise, in the same task (another caller found the screen moved, or a dwell):
    // `putBack` ends its transitions and the timer, so it is never drawn rising
    now: (part) => putAway(part),
  });

  /** As written, and out of the books. */
  function putAway(part: HTMLElement): void {
    phases.delete(part);
    clearTimeout(settling.get(part));
    settling.delete(part);
    putBack(part);
  }
  /** There at once, and never watched again. */
  function thereNow(part: HTMLElement): void {
    arrival.release(part);
    putAway(part);
  }

  /** Those that arrive together go in reading order: top first, then start to end. */
  function rise(arriving: readonly Arrival[]): void {
    const style = view!.getComputedStyle(root);
    const reveal = millisecondsOf(style.getPropertyValue("--xpui-time-reveal")) ?? times.reveal;
    // when a transition never says it ended (a hidden page, a part taken away), it ends anyway once the longest has run
    const settleMs = reveal * (1 + STEPS / 12) + 200;
    const rtl = style.direction === "rtl";
    const order = [...arriving].sort((a, b) => Math.round(a.box.top - b.box.top) || (rtl ? b.box.left - a.box.left : a.box.left - b.box.left));
    order.forEach(({ part }, i) => {
      phases.set(part, "rising");
      if (i > 0) part.style.setProperty(ORDER, String(Math.min(i, STEPS)));
      part.setAttribute(STATE, "rising");
      settling.set(part, setTimeout(() => done(part), settleMs));
    });
  }

  function done(part: HTMLElement): void {
    if (phases.get(part) === "rising") thereNow(part);
  }

  function showAll(): void {
    for (const part of [...phases.keys()]) thereNow(part);
  }

  // the part's own rise has ended (never a transition of something inside it)
  root.addEventListener("transitionend", (event) => event.propertyName === "translate" && done(event.target as HTMLElement), { signal });
  // stillness asked for while the page is open: what waited is shown by the behaviour, what already rose lands where it is going, now
  motion.onChange((reduced) => reduced && showAll());

  // Parts the page adds later follow the same rule: they wait only if they arrive below the screen. Only the root's own
  // children are watched, never the whole subtree.
  const isSelf = parts === "self";
  const added = new view.MutationObserver((records) => {
    for (const { addedNodes, removedNodes } of records) {
      for (const node of removedNodes) {
        arrival.release(node as HTMLElement);
        if (phases.has(node as HTMLElement)) thereNow(node as HTMLElement);
      }
      for (const node of addedNodes) if (node.nodeType === 1 && !signal.aborted) arrival.watch(node as HTMLElement);
    }
  });
  if (isSelf) arrival.watch(root);
  else {
    for (const part of root.children) arrival.watch(part as HTMLElement);
    added.observe(root, { childList: true });
  }

  signal.addEventListener("abort", () => {
    // the behaviour has shown what waited; what was rising is put back here
    showAll();
    added.disconnect();
  });
  return { parts };
});
