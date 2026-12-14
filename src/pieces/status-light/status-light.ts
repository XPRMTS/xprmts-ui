import { createSprings } from "../../behaviours/springs.ts";
import { createMount, everyFrame, type Motion } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { paint, type Lab } from "./glow.ts";
import { acrossOf, outlineOf, standOf, states, type Status } from "./halves.ts";
import { paintSmall } from "./small.ts";

export type { Status };
export const defaults = {
  /** A large light that is online breathes. */
  breathes: true,
};

const STATE = "data-xpui-state";
const SIZE = "data-xpui-size";

/** The picture of a large light in px: twice the light, for the glow. The stylesheet has the same. */
const PICTURE = 288;

/** How much light each has. */
const LIGHT = { online: 1, busy: 1, away: 0.6, offline: 0 } as const;

/**
 * About its square is what moves, so that it goes out slowly, like a lamp that cools down. A plain square root would be too steep
 * at the very end: the last thousandth of the way was a step that can be seen.
 */
const FOOT = 0.01;
const WHOLE = Math.sqrt(1 + FOOT) - Math.sqrt(FOOT);
const heatOf = (level: number): number => (level * WHOLE + Math.sqrt(FOOT)) ** 2 - FOOT;
/** One breath in seconds, and how much brighter and darker it gets. */
const BREATH = { seconds: 7, depth: 0.14 } as const;
const waveAt = (seconds: number): number => Math.sin((seconds * 2 * Math.PI) / BREATH.seconds);
/** The same wave for the browser, from 0 for the darkest to 1, in steps that are too short to be seen. */
const WAVE = Array.from({ length: 41 }, (_, i) => 0.5 + 0.5 * waveAt((i * BREATH.seconds) / 40));

const levelOf = (heat: number): number => Math.max(0, (Math.sqrt(Math.max(0, heat) + FOOT) - Math.sqrt(FOOT)) / WHOLE);

/** A computed colour in oklab, with how much of it covers the ground. Every one the stylesheet mixes is written that way. */
const labOf = (color: string): Lab | undefined => (color.startsWith("oklab(") ? (color.match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number) as unknown as Lab) : undefined);

/**
 * The same colour at its strongest, as light has it: a green gives more than a red, and the dark amber of a light ground glows
 * yellower than it is. Halfway between two colours, where the halves have next to none, the light has none either.
 */
function lightOf([, a, b]: Lab, onDark: boolean): Lab {
  const strength = Math.max(1e-4, Math.hypot(a, b));
  const [x, y] = [a / strength, b / strength];
  const turn = onDark ? -0.14 + 0.16 * Math.max(0, x * y) : -0.08 + 0.54 * Math.max(0, x * y);
  const [red, yellow] = [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
  const bright = 0.5 * yellow - 0.866 * red;
  const full = 0.2 * Math.min(1, (strength / 0.11) ** 2);
  return [0.765 + bright * (bright < 0 ? 0.09 : onDark ? 0.13 : 0.035), full * red, full * yellow];
}

/**
 * Two halves of one disc: they meet, part, fall out of step or turn their backs. The attribute on the root says which, and
 * whoever changes it, the halves go there from where they are. At rest no script runs. A large light that is online
 * breathes then: it is painted at both ends of a breath, and the browser fades one over the other. Out of sight not even that.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const view = root.ownerDocument.defaultView ?? window; // a clone of a <template> has no window until it is on a page
  const part = <Kind extends Element>(name: string): Kind => root.querySelector<Kind>(`.xpui-status-light__${name}`)!;
  const point = part<HTMLElement>("point");
  const picture = part<HTMLCanvasElement>("picture");
  const said: HTMLElement | null = part("said"); // none where another piece shows the light and says the state itself
  const [bed, ...halves] = (["bed", "front", "back"] as const).map((name) => part(name)) as [Element, Element, Element];

  const read = (): Status => states.find((state) => state === root.getAttribute(STATE)) ?? "online";
  const isLarge = (): boolean => root.getAttribute(SIZE) === "large";
  let state = read();
  let wasLarge = isLarge();
  let light: Lab = [0.8, 0, 0];

  /** Out of sight counts as less movement: what was on its way is there at once. */
  let isSeen = true;
  const landing: ((reduced: boolean) => void)[] = [];
  const ours: Motion = {
    get reduced() {
      return !isSeen || motion.reduced;
    },
    onChange: (listener) => void landing.push(listener),
  };
  const land = (): void => landing.forEach((listener) => listener(true));
  motion.onChange((reduced) => {
    if (reduced) land();
    if (isLarge()) draw(moving.now);
  });

  /** A small light in the screen's own pixels. */
  let across = 12;
  function measure(): void {
    const size = parseFloat(view.getComputedStyle(point).width) || 12;
    const ratio = view.devicePixelRatio || 1;
    across = acrossOf(size * ratio);
    if (isLarge()) picture.style.removeProperty("--xpui-status-light-picture");
    else picture.style.setProperty("--xpui-status-light-picture", `${(across * 2) / ratio}px`);
  }
  measure();

  /** Where all of it stands in a state, with no change on its way. */
  const at = (next: Status) => ({ ...standOf(next, isLarge(), across), heat: heatOf(LIGHT[next]), grey: Number(next === "offline"), whole: Number(next === "online"), leanFirst: Number(next === "away"), lean: Number(next === "away") });
  /**
   * Two that follow the same count, one ahead of the other, make a wave of what is between them: it comes and goes by itself,
   * and one that begins while another runs only adds to it.
   */
  const start = { ...at(state), changed: 0, change: 0, met: 0, meet: 0, tinted: 0, tint: 0, looks: 0 };
  /** How far into its breaths it is, in seconds, whether somebody waits for it to come to rest, and whether it was drawn since the last frame. */
  let [breathed, isWaiting, isDrawn] = [0, false, false];
  /** What lies over the picture and fades, with the time it has, while it breathes by itself. */
  let over: HTMLCanvasElement | undefined;
  let breath: Animation | undefined;
  let paintEnds = (): boolean => false;
  const moving = createSprings({ root, motion: ours, signal }, start, draw);

  function draw(now: typeof start): void {
    stopBreath();
    const swell = Math.min(1.2, 3 * (now.changed - now.change));
    const meet = Math.min(1, 3 * (now.met - now.meet));
    const pale = isLarge() ? Math.min(1, 5.7 * (now.tinted - now.tint)) : 0;
    // a change takes the breath along: there is as much of it as there is of "online", so it never begins or ends with a jump
    const isBreathing = mayBreathe() && (state === "online" || now.whole !== 0);
    if (!isBreathing) breathed = 0;
    const deep = BREATH.depth * now.whole;
    isDrawn = true;
    const side = 0.75 * now.lean - 1.1 * Math.max(0, now.leanFirst - now.lean);
    halves.forEach((half, i) => half.setAttribute("d", outlineOf(now, i ? "back" : "front"))); // what stands where nothing can be painted
    const [ground, front, back] = [bed, ...halves].map((one) => labOf(view.getComputedStyle(one).color));
    if (!ground || !front || !back) return void point.removeAttribute("data-xpui-lit");
    const onDark = front[0] > 0.63; // the colours for a dark ground are all lighter than this, and the others darker
    if (state !== "offline") light = lightOf(front, onDark); // while the halves go grey, their light keeps its colour
    const full = levelOf(now.heat) * (onDark ? 1 + 0.25 * now.whole : 1);
    const lit = { front, back, bed: ground, light, onDark, level: full * (1 + deep * waveAt(breathed)), swell, meet, side, grey: now.grey, pale };
    const width = Math.round(PICTURE * Math.min(2, view.devicePixelRatio));
    const isPainted = isLarge() ? paint(picture, width, now, lit) : paintSmall(picture, across, now, lit, { color: view.getComputedStyle(point).borderTopColor, width: Math.max(1, Math.round(2 * view.devicePixelRatio)) });
    if (!isPainted) return void point.removeAttribute("data-xpui-lit");
    point.setAttribute("data-xpui-lit", "");
    if (!isBreathing) return;
    paintEnds = () => {
      const low = { ...lit, level: full * (1 - deep) };
      over ??= picture.cloneNode() as HTMLCanvasElement;
      return paint(over, width, now, low, full * (1 + deep)) && paint(picture, width, now, low);
    };
    waitForRest();
  }

  const mayBreathe = (): boolean => options.breathes && isLarge() && !ours.reduced && !signal.aborted;

  /** A drawing begins with the breath where it was, and once nothing was drawn for a frame, the browser breathes on from there. */
  function waitForRest(): void {
    if (isWaiting) return;
    isWaiting = true;
    everyFrame((seconds) => {
      if (!isDrawn) {
        isWaiting = false;
        if (state === "online" && mayBreathe() && paintEnds()) startBreath();
        return false;
      }
      breathed += seconds;
      isDrawn = false;
      return true;
    }, signal);
  }

  function startBreath(): void {
    picture.after(over!);
    breath = over!.animate({ opacity: WAVE }, { duration: BREATH.seconds * 1000, iterations: Infinity });
    breath.currentTime = breathed * 1000;
  }

  function stopBreath(): void {
    if (!breath) return;
    breathed = Number(breath.currentTime) / 1000;
    breath.cancel();
    breath = undefined;
    over!.remove();
  }

  let [changes, meets, tints] = [0, 0, 0];

  function change(): void {
    const next = read();
    if (next === state && isLarge() === wasLarge) return;
    if (isLarge() !== wasLarge) {
      wasLarge = isLarge();
      measure();
      if (next !== state) {
        state = next;
        say();
      }
      return moving.set(at(next));
    }
    // Reveal the next label from the light outwards. Keep both words in the
    // same grid cell and retire any interrupted pair before starting another.
    if (said && !isLarge()) {
      for (const word of states) {
        const label = part(`word--${word}`);
        if (!ours.reduced && (word === next || word === state)) label.setAttribute("data-xpui-wipe", word === next ? "in" : "out");
        else label.removeAttribute("data-xpui-wipe");
      }
    }
    const [gone, comes] = [state === "offline", next === "offline"];
    const { turn, apart, slip, radius, over, heat, grey, whole, leanFirst, lean } = at(next);
    state = next;
    // into their own places first and then over, or the other way round, so that the two never touch
    moving.to({ turn, apart, slip }, comes ? springs.follow : gone ? springs.share : springs.glide);
    moving.to({ radius, over, leanFirst, whole }, springs.glide);
    moving.to({ heat, lean }, springs.breathe);
    moving.to({ grey }, springs.turn);
    changes++;
    moving.to({ changed: changes }, springs.glide);
    moving.to({ change: changes }, springs.breathe);
    if (next === "online") {
      meets++;
      moving.to({ met: meets }, springs.glide);
      moving.to({ meet: meets }, springs.breathe);
    }
    if (isLarge() && !gone && !comes) {
      tints++;
      moving.to({ tinted: tints }, springs.track);
      moving.to({ tint: tints }, springs.turn);
    }
    say();
  }

  function say(): void {
    if (!said) return;
    const name = said.getAttribute("data-xpui-of");
    const word = part(`word--${state}`).textContent!;
    said.textContent = name ? `${name}: ${word}` : word;
  }

  const told = new MutationObserver(change);
  told.observe(root, { attributeFilter: [STATE, SIZE] });
  const sight = new view.IntersectionObserver((entries) => {
    isSeen = entries.at(-1)!.isIntersecting;
    if (!isSeen) {
      land();
      if (breath) draw(moving.now);
      return;
    }
    const was = across;
    measure();
    if (across === was) draw(moving.now); // while it was hidden or on no page, its ground may have become another
    else moving.set(at(state));
  });
  sight.observe(point);
  signal.addEventListener("abort", () => {
    told.disconnect();
    sight.disconnect();
    state = read();
    say();
    draw({ ...start, ...at(state) });
  });
  // another ground, or another look: the stylesheet takes the colours there, and the picture is made again as long as they move
  let looks = 0;
  let ratio = view.devicePixelRatio;
  const resized = (): void => {
    if (ratio === view.devicePixelRatio) return; // the window has another size, and the light has not
    ratio = view.devicePixelRatio;
    measure();
    moving.set(at(state));
  };
  view.addEventListener("resize", resized, { signal }); // a zoomed page has other pixels
  point.addEventListener("transitionrun", () => moving.to({ looks: ++looks }, springs.turn), { signal });
  point.addEventListener("transitionend", () => draw(moving.now), { signal });

  draw(start);
  return {
    set(next: Status): void {
      if (next === "online") root.removeAttribute(STATE);
      else root.setAttribute(STATE, next);
    },
  };
});
