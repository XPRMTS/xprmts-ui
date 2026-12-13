import type { PieceContext } from "../core/runtime/index.ts";
import type { Spring } from "../core/spring.ts";
import { createSprings } from "./springs.ts";

/** On the root while the edge is anywhere but home. Its value is the ending that was asked for. */
export const TURNING = "data-xpui-turning";

/**
 * How the words that come out from behind the edge arrive. `edge`: the edge itself uncovers them, cut by one straight line, and
 * nothing is faded. `fade`: they come in by their own light, a moment after the edge has passed. The piece's CSS draws either; it
 * hears which one it is from the value of `TURNING`.
 */
export type Ending = "edge" | "fade";

export interface TurnOptions {
  /** The custom property on the root that carries the edge: 0 at home, 1 all the way across. The piece's CSS draws it. */
  readonly property: string;
  /** The way out, and the way home too if `home` is not given. */
  readonly spring: Spring;
  /** The way home, where it has to be quicker than the way out: no word is under the edge for longer than the reader can bear. */
  readonly home?: Spring;
  /** How what comes out from behind the edge arrives. `edge` if it is not given. */
  readonly ending?: Ending;
  /** What one whole share is in pixels, asked when a pass begins: it settles within half a pixel and does not run on. */
  width(): number;
  /** The share from which no word of the old text is uncovered any more. 1 if it is not given, and for anything that is no share. */
  covered?(): number;
  /** A cover begins, with less movement too: whatever the edge carries is set up here, never while it is out. */
  begin?(): void;
  /** Every word of the old text is under the edge: change it now. With less movement it is called at once. */
  swap?(): void;
  /** Asked once the edge is home, after a cover or an uncover: more words came while it was out, and it goes out again. */
  due?(): boolean;
}

export interface Turn {
  /** Edge out until it covers the old words, `swap`, edge home. False, and nothing done, while a pass is on. */
  cover(): boolean;
  /** The edge is all the way across now and goes home: new words come out from behind it. False, and nothing done, while a cover is on. */
  uncover(): boolean;
  /** The edge is home at once, and whatever was on its way is dropped. */
  stop(): void;
  busy(): boolean;
  /** Where the edge stands, from 0 to 1. */
  edge(): number;
}

const share = (value: number): number => Math.min(1, Math.max(0, value));
/** A width that is no number (or no finite one) is none: the edge still runs, it just does not travel. */
const reach = (width: number): number => (Number.isFinite(width) ? Math.abs(width) : 0);

/**
 * One hard edge for the change of words, driven by one spring: a word is cut by it and never faded, except where the page asks for
 * the `fade` ending, which comes in by its own light once the edge has passed. Nothing is on top of anything else. `cover` is the wall that runs out of its slice across the old words, changes them while it covers every one,
 * and goes home. `uncover` is the same way home alone, for words that are already new and come out from behind the edge: the
 * end of a word that grew, with what follows it giving way.
 */
export function createTurn({ root, motion, signal }: Pick<PieceContext<object>, "root" | "motion" | "signal">, options: TurnOptions): Turn {
  const { property, spring, home = spring, ending = "edge" } = options;
  /** `back` is the way home of a cover, `free` that of an uncover. */
  let phase: "rest" | "out" | "back" | "free" = "rest";
  let covers = 1;
  let size = 0;
  const styled = root.hasAttribute("style"); // a style attribute the page had is its own

  const edge = createSprings({ root, motion, signal }, { share: 0 }, ({ share: now }) => {
    root.style.setProperty(property, String(share(now)));
    if (share(now) > 0) root.setAttribute(TURNING, ending);
    else root.removeAttribute(TURNING);
    if (phase === "out" && now >= covers) {
      options.swap?.();
      phase = "back";
      edge.to({ share: 0 }, home, { share: size });
    } else if ((phase === "back" || phase === "free") && now === 0) {
      phase = "rest";
      if (options.due?.()) cover();
    }
  });

  function cover(): boolean {
    if (phase !== "rest") return false;
    options.begin?.();
    if (motion.reduced) return options.swap?.(), true;
    size = reach(options.width());
    const asked = options.covered?.() ?? 1;
    covers = Number.isFinite(asked) ? share(asked) : 1;
    phase = "out";
    edge.to({ share: 1 }, spring, { share: size });
    return true;
  }

  signal.addEventListener("abort", () => {
    root.removeAttribute(TURNING);
    root.style.removeProperty(property);
    if (!styled && root.getAttribute("style") === "") root.removeAttribute("style"); // the last property out leaves style="" behind
  });

  return {
    cover,
    uncover() {
      if (phase === "out" || phase === "back") return false;
      size = reach(options.width());
      phase = "free";
      edge.set({ share: 1 });
      edge.to({ share: 0 }, home, { share: size });
      return true;
    },
    stop() {
      phase = "rest";
      if (!signal.aborted) edge.set({ share: 0 });
    },
    busy: () => phase !== "rest",
    edge: () => share(edge.now.share),
  };
}
