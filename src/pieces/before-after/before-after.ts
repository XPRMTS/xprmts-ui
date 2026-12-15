import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { beyond, blade, CATCH, clamp, lean, nearness, onPixel, percentOf, trail, wordsFor } from "./edge.ts";
import { watchHand } from "./hand.ts";
import { joinTwins } from "./twins.ts";

export const defaults = {};

/** On the root when someone has put the edge somewhere: `detail.percent` is how much of the width the light version has. */
export const CHANGE = "xpui-before-after-change";

/**
 * One card drawn twice, in light and in dark, and the edge between them answers the hand: it bends to it, is caught and carried, and
 * springs straight when it's let go. Both halves work, and what is done in one shows in the other. Under the edge lies a real
 * range: the keyboard and a screen reader meet that.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const view = root.ownerDocument.defaultView!;
  const find = <One extends Element = HTMLElement>(name: string): One => root.querySelector<One>(`.xpui-before-after__${name}`)!;
  const stage = find("stage");
  const range = find<HTMLInputElement>("range");
  const sheets = find("sheets");
  const over = find("over");
  const line = find<SVGPathElement>("edge");
  joinTwins(root, signal);

  let left = 0;
  let width = 0;
  let height = 0;
  /** Where the edge is meant to stand (0 to 1), whatever it is doing on its way there. */
  let goal = 0.5;
  /** The hand holds it. `caught`: it has arrived at the hand, which carries it from now on. */
  let held = false;
  let caught = false;

  // `x` is the edge, `handX` and `handY` the hand, `there` whether there is one, `grip` how firmly it holds (1 is full)
  const edge = createSprings({ root, motion, signal }, { x: 0, handX: 0, handY: 0, there: 0, grip: 0 }, ({ x, handX, handY, there, grip }) => {
    const ahead = handX - x;
    if (held !== caught && Math.abs(ahead) <= CATCH) caught = held; // at both ends it looks the same, so nothing jumps
    const density = view.devicePixelRatio || 1;
    const place = onPixel(caught ? handX - trail(ahead) : x, density, left);
    // asked for less movement, it stays straight
    const bend = motion.reduced ? 0 : (caught ? handX - place : lean(handX - place)) * there;
    const firm = clamp(grip * nearness(handX - place));
    over.style.setProperty("clip-path", Math.abs(bend) < 0.25 ? `inset(0 0 0 ${place}px)` : `path("${beyond(place, handY, bend, width, height)}")`);
    // a browser puts a drawing on whole pixels by itself, and a cut not: where the box begins between two, the drawing makes up for it
    line.setAttribute("d", blade(place + left - onPixel(left, density), handY, bend, firm, height));
  });

  // measured when the size changes, and when a press or the pointer arrives: never per move
  const measure = (): DOMRect => {
    const box = sheets.getBoundingClientRect();
    ({ left, width, height } = box);
    return box;
  };
  const watch = new view.ResizeObserver(() => {
    measure();
    if (width > 0) edge.set({ x: goal * width });
  });
  watch.observe(sheets);
  signal.addEventListener("abort", () => watch.disconnect());

  function aim(share: number, how: "glide" | "now" = "glide"): void {
    goal = clamp(share);
    range.value = String(percentOf(goal));
    range.setAttribute("aria-valuetext", wordsFor(percentOf(goal), "Light", "dark"));
    if (how === "now") edge.set({ x: goal * width });
    else edge.to({ x: goal * width }, held ? springs.track : springs.turn, { x: 1 });
  }
  const said = (): void => void root.dispatchEvent(new CustomEvent(CHANGE, { bubbles: true, detail: { percent: percentOf(goal) } }));

  measure();
  aim(0.5, "now");

  // the keyboard and a screen reader: the range's own value
  range.addEventListener("input", () => {
    caught = false;
    aim(Number(range.value) / 100);
    said();
  }, { signal });

  const inside = (x: number, y: number): { handX: number; handY: number } => ({ handX: clamp(x, 0, width), handY: clamp(y, 0, height) });
  const PX = { handX: 1, handY: 1, there: 64, grip: 8 };
  /** How much of a hand there is, and how firmly it holds. */
  const feel = (there: number, grip: number): void => edge.to({ there, grip }, there ? springs.touch : springs.settle, PX);
  const arrive = (x: number, y: number): void => {
    if (edge.now.there < 0.01) edge.set(inside(x, y)); // it begins where the hand is, and not where the last one was
  };
  const carry = (x: number, y: number): void => {
    edge.set(inside(x, y));
    aim(edge.now.handX / width);
  };

  watchHand(stage, {
    measure,
    at: () => goal * width,
    near(x, y) {
      arrive(x, y);
      if (!caught) edge.to(inside(x, y), springs.track, PX);
      feel(1, 0.4);
    },
    touch(x, y) {
      arrive(x, y);
      feel(1, 1);
    },
    take(x, y) {
      if (root.ownerDocument.activeElement === range) range.blur(); // the keyboard's ring goes once the hand takes over
      held = true;
      carry(x, y);
      feel(1, 1);
    },
    carry,
    drop(stays) {
      held = false;
      aim(goal);
      feel(stays ? 1 : 0, stays ? 0.4 : 0);
      said();
    },
    away: () => feel(0, 0),
  }, (target) => target === stage || (target as HTMLElement | null)?.matches?.(".xpui-before-after__sheet") === true, signal);

  return {
    /** The share of the width that the light version has, 0 to 1. */
    value: (): number => goal,
    /** Puts the edge there, and it goes there softly. */
    set(share: number): void {
      caught = false;
      aim(share);
      said();
    },
    /** In the middle again, at once. */
    reset(): void {
      edge.set({ there: 0, grip: 0 });
      aim(0.5, "now");
    },
  };
});
