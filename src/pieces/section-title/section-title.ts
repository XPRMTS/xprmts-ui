import { createMount } from "../../core/runtime/index.ts";
import { curves, times, type CurveName } from "../../tokens/motion.ts";
import { watchArrival } from "../../behaviours/arrival.ts";

export const defaults = {};

/** Below the screen: the title waits under the line it will stand on, and the rule is not drawn yet. Nothing changes size. */
const WAITING = "data-xpui-waiting";
/** While it lifts, the words are cut at the line they come out of. */
const LIFTING = "data-xpui-lifting";
/** How long a copy mounted off the page is looked for, in ms. Never put on the page, it simply stands whole. */
const LANDING_MS = 2000;
/** The lift takes this share of a base before the rule starts to shorten. */
const OVERLAP = 0.7;

export type SectionTitleState = "rest" | "waiting" | "lifting";

/** A cubic-bezier curve as a function of time, 0 to 1. */
function curve(name: CurveName): (t: number) => number {
  const [x1, y1, x2, y2] = curves[name];
  const at = (a: number, b: number, t: number): number => 3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let low = 0;
    let high = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (at(x1, x2, mid) < x) low = mid;
      else high = mid;
    }
    return at(y1, y2, (low + high) / 2);
  };
}

const share = (time: number, from: number, length: number): number => Math.min(1, Math.max(0, (time - from) / length));

export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const rule = root.querySelector<HTMLElement>(".xpui-section-title__rule");
  const words = root.querySelector<HTMLElement>(".xpui-section-title__words");
  /** The words inside the heading: they move, the heading's own box (the link target) never does. */
  const title = root.querySelector<HTMLElement>(".xpui-section-title__text");
  let state: SectionTitleState = "rest";
  let runs: Animation[] = [];

  const api = { state: (): SectionTitleState => state };
  // without its parts, or in a browser that cannot animate, it stands whole and nothing waits
  if (!rule || !words || !title || typeof title.animate !== "function") return api;

  const show = (): void => {
    const ended = runs;
    runs = [];
    for (const run of ended) run.cancel();
    root.removeAttribute(WAITING);
    root.removeAttribute(LIFTING);
    state = "rest";
  };

  /** A page's speed reaches the piece through its time tokens. */
  const timeOf = (name: keyof typeof times): number => {
    const read = Number.parseFloat(root.ownerDocument.defaultView?.getComputedStyle(root).getPropertyValue(`--xpui-time-${name}`) ?? "");
    return Number.isFinite(read) && read > 0 ? read : times[name];
  };

  /** The longest line of the title, which the rule is drawn to. */
  const longest = (fallback: number): number => {
    const range = root.ownerDocument.createRange();
    range.selectNodeContents(title);
    const widths = [...range.getClientRects()].map(({ width }) => width);
    return widths.length > 0 ? Math.max(...widths) : fallback;
  };

  /**
   * One time drives everything. The rule is drawn standing on the foot of the words' own box, lifts to its place, and shortens
   * there. The words keep below it all the room their box keeps round them for the cut (accents above, tails below), so they come
   * up out of the line they stand on, first line first, and no accent ever reaches the rule. Worked out once, as frames that the
   * compositor runs: nothing of it waits for the page's own script.
   */
  function lift(): void {
    const restAt = rule!.getBoundingClientRect();
    const wordsAt = words!.getBoundingClientRect();
    if (restAt.width <= 0 || wordsAt.height <= 0) return show();
    // the room the stylesheet gives the words for the cut, above and below: not part of the line they stand on
    const room = root.ownerDocument.defaultView?.getComputedStyle(words!);
    const above = Number.parseFloat(room?.paddingTop ?? "") || 0;
    const under = Number.parseFloat(room?.paddingBottom ?? "") || 0;
    const top = wordsAt.top + above;
    const foot = wordsAt.bottom - under;
    const drawn = Math.max(1, longest(wordsAt.width) / restAt.width);
    const travel = foot - restAt.height - restAt.top;
    const quick = timeOf("quick");
    const base = timeOf("base");
    const shortenFrom = quick + base * OVERLAP;
    const total = shortenFrom + quick;
    const out = curve("out");
    const cine = curve("cine");
    const count = Math.max(2, Math.ceil(total / 16));
    const ruleFrames: Keyframe[] = [];
    const titleFrames: Keyframe[] = [];
    for (let i = 0; i <= count; i++) {
      const time = (i / count) * total;
      const y = travel * (1 - cine(share(time, quick, base)));
      const x = out(share(time, 0, quick)) * drawn + (1 - drawn) * out(share(time, shortenFrom, quick));
      // the room for the tails is kept only as far as the rule still has to rise, so the words end exactly where they rest
      const below = Math.max(0, restAt.top + y + restAt.height + above + (travel > 0 ? under * (y / travel) : 0) - top);
      const offset = i / count;
      ruleFrames.push({ offset, transform: `translateY(${y}px) scaleX(${x})` });
      titleFrames.push({ offset, transform: `translateY(${below}px)` });
    }
    root.removeAttribute(WAITING);
    root.setAttribute(LIFTING, "");
    state = "lifting";
    const timing: KeyframeAnimationOptions = { duration: total, easing: "linear" };
    runs = [rule!.animate(ruleFrames, timing), title!.animate(titleFrames, timing)];
    const these = runs;
    Promise.all(these.map((run) => run.finished)).then(
      () => runs === these && show(),
      () => {}, // cancelled: whoever cancelled it has shown it whole
    );
  }

  /**
   * Watched from the frame it is on the page: a copy mounted before (a script that builds it, then puts it in) is looked for
   * a while. The trigger is the kit's own (src/behaviours/arrival.ts), the one the scroll reveal uses.
   */
  const start = (): void => {
    const view = root.ownerDocument.defaultView;
    if (!view) return;
    watchArrival(view as Window & typeof globalThis, signal, {
      motion,
      wait: () => {
        root.setAttribute(WAITING, "");
        state = "waiting";
      },
      arrive: () => {
        if (state !== "waiting") return;
        if (motion.reduced) show();
        else lift();
      },
      // also right after `arrive` in the same task (the kit found a jump later in that frame): the rise that began is ended, whole at once
      now: show,
    }).watch(root);
  };
  if (root.isConnected === false) {
    let since: number | undefined;
    const look = (now: number): void => {
      if (signal.aborted) return;
      since ??= now;
      if (root.isConnected) start();
      else if (now - since < LANDING_MS) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  } else start();
  // a movement under way ends at once; a waiting title is the watcher's to show
  motion.onChange((reduced) => reduced && state === "lifting" && show());
  signal.addEventListener("abort", show);
  return api;
});
