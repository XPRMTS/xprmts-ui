import { createSprings } from "../../behaviours/springs.ts";
import { createMount, type PieceContext } from "../../core/runtime/index.ts";
import { defineSpring } from "../../core/spring.ts";

export const defaults = {};

const SHARE = defineSpring(289, 1);
const GAP = defineSpring(676, 1);
const SWEEP = defineSpring(729, 1);
/** The slice that runs across the words. */
const SLICE = 3;

const TELLS = ["data-xpui-tone", "data-xpui-sign"] as const;

const set = (element: HTMLElement, name: string, value: string | number): void => element.style.setProperty(`--xpui-badge-${name}`, String(value));

const nameOf = (word: HTMLElement | undefined): string => word?.getAttribute("data-xpui-state") ?? "";

interface Badge {
  /** The name of the state it is in. */
  state(): string;
  to(state: string): void;
}

/** One badge. Its words say themselves how the block stands for each of them. */
function createBadge(badge: HTMLElement, context: Pick<PieceContext<object>, "root" | "motion" | "signal">): Badge {
  const words = [...badge.querySelectorAll<HTMLElement>(".xpui-badge__word")];
  const room = badge.querySelector<HTMLElement>(".xpui-badge__words");
  /** 1 where the sign stands in place of the block. */
  const signed = (): number => (badge.hasAttribute("data-xpui-sign") ? 1 : 0);
  const shareOf = (word: HTMLElement | undefined): number => parseFloat(word?.getAttribute("data-xpui-share") ?? "1");
  let word = words.find((word) => !word.ariaHidden);
  let before: HTMLElement | undefined;
  let blade: HTMLElement | undefined;
  let closes = false; // the cut, once the slice has come far enough
  let wide = 0; // how far the slice runs: over the longer of the two words

  const block = createSprings(
    context,
    { share: shareOf(word), gap: signed(), mark: signed(), swept: 1 },
    ({ share, gap, mark, swept }) => {
      set(badge, "share", share);
      set(badge, "gap", gap);
      set(badge, "mark", mark);
      // on its way the sign is the block with its cut closing. Once nobody could tell the two apart, it is the one drawing
      if (signed() && (mark < 0.99 || Math.abs(share - shareOf(word)) > 0.01)) badge.setAttribute("data-xpui-is", "closing");
      else badge.removeAttribute("data-xpui-is");
      if (!blade) return;
      set(badge, "swept", `${swept * wide}px`);
      before?.style.setProperty("opacity", String(Math.max(0, 1 - 4.5 * swept)));
      blade.style.opacity = String(Math.min(1, 9 * (1 - swept), 12 * swept));
      if (swept > 0.6 && closes) {
        closes = false;
        block.to(signed() ? { mark: 1 } : { gap: 0 }, GAP);
      }
      if (swept > 0.995) finish();
    },
  );

  /** The new word stands alone. */
  function finish(): void {
    blade?.remove();
    blade = undefined;
    for (const part of [before, word]) {
      part?.removeAttribute("data-xpui-is");
      part?.style.removeProperty("opacity");
      part?.style.removeProperty("--xpui-badge-had");
    }
    before = undefined;
  }
  context.signal.addEventListener("abort", () => {
    finish();
    block.set({ share: shareOf(word), gap: signed(), mark: signed() });
  });

  function to(state: string): void {
    if (context.signal.aborted) return;
    const next = words.find((word) => nameOf(word) === state);
    if (!next) throw new Error(`this badge has no state "${state}". It has: ${words.map(nameOf).join(", ")}`);
    if (next === word) return;

    // a word that was still arriving is the old one now, as far as it had come
    const had = blade ? `${block.now.swept * wide}px` : undefined;
    finish();
    before = word;
    word = next;
    before?.setAttribute("aria-hidden", "true");
    word.removeAttribute("aria-hidden");
    for (const name of TELLS) {
      const value = word.getAttribute(name);
      if (value === null) badge.removeAttribute(name);
      else badge.setAttribute(name, value);
    }

    // in a panel that is still closed there is no width to run across: the word stands there when it opens
    const moves = !context.motion.reduced && room !== null && word.offsetWidth > 0;
    closes = moves;
    if (moves) {
      wide = Math.max(before?.offsetWidth ?? 0, word.offsetWidth) + SLICE;
      before?.setAttribute("data-xpui-is", "leaving");
      if (had) before?.style.setProperty("--xpui-badge-had", had);
      word.setAttribute("data-xpui-is", "coming");
      blade = room.ownerDocument.createElement("span");
      blade.className = "xpui-badge__blade";
      blade.ariaHidden = "true";
      room.append(blade);
      block.set({ swept: 0, mark: 0, gap: Math.max(block.now.gap, 0.7) });
      block.to({ swept: 1 }, SWEEP);
    }
    block.to({ share: shareOf(word) }, SHARE);
    block.to(moves ? { gap: 1 } : { gap: signed(), mark: signed() }, GAP);
  }
  return { state: () => nameOf(word), to };
}

export const mount = createMount(defaults, (context) => {
  const badges = [...context.root.querySelectorAll<HTMLElement>(".xpui-badge__one")].map((badge) => createBadge(badge, context));
  const start = badges.map((badge) => badge.state());
  const at = (which: number): Badge => {
    const badge = badges[which];
    if (!badge) throw new Error(`there is no badge ${which} in here`);
    return badge;
  };
  return {
    /** Changes a badge to another of its states, by name: `to("done")`, or `to("done", 2)` for the third one in here. */
    to: (state: string, which = 0): void => at(which).to(state),
    /** The name of the state a badge is in. */
    state: (which = 0): string => at(which).state(),
    /** Back to the states they were mounted in. */
    reset: (): void => badges.forEach((badge, i) => badge.to(start[i]!)),
  };
});
