import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { beyond, blade, CATCH, clamp, lean, nearness, offsetAt, onPixel, percentOf, trail, wordsFor } from "./edge.ts";
import { watchHand } from "./hand.ts";
import { photos } from "./photos.ts";
import { joinTwins } from "./twins.ts";

export const defaults = {};

/** On the root when someone has put the edge somewhere: `detail.percent` is how much of the width the left version has. */
export const CHANGE = "xpui-before-after-change";

export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const view = root.ownerDocument.defaultView!;
  const find = <One extends Element = HTMLElement>(name: string): One => root.querySelector<One>(`.xpui-before-after__${name}`)!;
  const stage = find("stage");
  const range = find<HTMLInputElement>("range");
  const sheets = find("sheets");
  const over = find("over");
  const line = find<SVGPathElement>("edge");
  const knob = find("grip");
  const day = find("day");
  const night = find("night");
  const half = find("half");
  const percent = half.querySelector("span")!;
  const cards = root.querySelectorAll<HTMLElement>(".xpui-before-after__card");
  const twins = cards.length ? joinTwins(root, signal) : undefined;
  let personal = false;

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
    const bend = motion.reduced || (!held && (goal === 0 || goal === 1)) ? 0 : (caught ? handX - place : lean(handX - place)) * there;
    const firm = clamp(grip * nearness(handX - place));
    // Only the divider cuts the overlay. The frame owns all four outer edges, even at fractional page offsets.
    const cut = place <= 0 ? -2 : place >= width ? width + 2 : place;
    over.style.setProperty("clip-path", Math.abs(bend) < 0.25 ? `inset(-2px -2px -2px ${cut}px)` : `path("${beyond(place, handY, bend, width, height)}")`);
    line.style.opacity = String(clamp((Math.min(place, width - place) + Math.abs(bend)) / 5));
    const handle = place + offsetAt((cards.length ? 26 : height * 0.65) - handY, bend);
    knob.style.setProperty("translate", `calc(-50% + ${handle - width / 2}px) -50%`);
    knob.style.setProperty("opacity", String(clamp((Math.min(handle, width - handle) - 17) / 12)));
    // a browser puts a drawing on whole pixels by itself, and a cut not: where the box begins between two, the drawing makes up for it
    line.setAttribute("d", blade(place + left - onPixel(left, density), handY, bend, firm, height));
  });

  // measured when the size changes, and when a press or the pointer arrives: never per move
  const measure = (): DOMRect => {
    const box = sheets.getBoundingClientRect();
    ({ left, width, height } = box);
    twins?.(percentOf(goal), box);
    return box;
  };
  const watch = new view.ResizeObserver(() => {
    measure();
    if (width > 0) edge.set({ x: goal * width });
  });
  watch.observe(sheets);
  signal.addEventListener("abort", () => watch.disconnect());

  let lastValue = -1;
  function aim(share: number, how: "glide" | "now" = "glide"): void {
    goal = clamp(share);
    const value = percentOf(goal);
    if (value !== lastValue) {
      lastValue = value;
      range.value = String(value);
      percent.textContent = value + "%";
      half.setAttribute("aria-label", value + "% · Center divider");
      day.setAttribute("aria-pressed", String(value === 100));
      night.setAttribute("aria-pressed", String(value === 0));
      half.setAttribute("aria-pressed", String(value === 50));
      if (cards.length) {
        twins?.(value);
        cards[0]!.inert = value === 0;
        cards[1]!.inert = value === 100;
      }
      const [first, last] = personal ? ["Before", "after"] : cards.length ? ["Light", "dark"] : ["Day", "night"];
      range.setAttribute("aria-valuetext", wordsFor(value, first, last));
    }
    if (how === "now") edge.set({ x: goal * width });
    else edge.to({ x: goal * width }, held ? springs.track : springs.turn, { x: 1 });
  }
  const said = (): void => void root.dispatchEvent(new CustomEvent(CHANGE, { bubbles: true, detail: { percent: percentOf(goal) } }));

  measure();
  aim(0.5, "now");
  photos(root, signal, (active) => {
    personal = active;
    lastValue = -1;
    range.setAttribute("aria-label", active ? "Before image width" : "Daylight width");
    caught = false;
    aim(0.5);
    said();
  });

  for (const [button, share] of [[day, 1], [night, 0], [half, 0.5]] as const) {
    button.addEventListener("click", () => {
      caught = false;
      aim(share);
      said();
    }, { signal });
  }

  // The native slider handles arrow keys, Page Up, Page Down, Home and End.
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
    if (width > 0) aim(edge.now.handX / width);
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
    /** The share of the width that the left version has, 0 to 1. */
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
