import { watchSeen } from "../../behaviours/seen.ts";
import { createMount } from "../../core/runtime/index.ts";
import { glowFor, halves, hex, parseColor, pick, textFor, type Rgb } from "./color.ts";
import { swapOnPointer } from "./stage.ts";

export const defaults = {};

/** `ink` (the house ink: nothing read yet, or nothing that can be read), `lit` (the work's color) or `off` (forced colors). */
export type AmbientState = "ink" | "lit" | "off";

/** One color for each ground. */
export interface Pair {
  readonly light: string;
  readonly dark: string;
}

const GIVEN = "data-xpui-ambient";
const RELIGHT = "data-xpui-relight";
const ON = "data-xpui-on";
const PAIR = "data-xpui-pair";
const HALVES = ["--xpui-pair-light", "--xpui-pair-dark"] as const;
/** The work is read at this size: enough for its color, and a few microseconds of work. */
const SAMPLE = 32;

export const mount = createMount(defaults, ({ root, motion, signal }) => {
  // a piece cloned from a template has no window until it is on a page: the script's page stands in
  const doc = root.ownerDocument.defaultView ? root.ownerDocument : document;
  const win = doc.defaultView!;
  const forced = win.matchMedia("(forced-colors: active)");
  const paints = root.getAttribute("data-xpui-paints") ?? "box";
  const picture = root.querySelector<HTMLImageElement>("img[data-xpui-ambient-source]") ?? root.querySelector<HTMLImageElement>("img");

  const ownPair = !root.hasAttribute(PAIR);
  if (ownPair) root.setAttribute(PAIR, "");
  const made: HTMLElement[] = [];
  const lights: HTMLElement[] = paints === "none" ? [] : [...root.querySelectorAll<HTMLElement>(":scope > .xpui-ambient-light__glow")].slice(0, 2);
  while (paints !== "none" && lights.length < 2) {
    const light = doc.createElement("span");
    light.className = "xpui-ambient-light__glow";
    light.setAttribute(PAIR, "");
    light.setAttribute("aria-hidden", "true");
    root.prepend(light);
    made.push(light);
    lights.push(light);
  }

  /** The work's own color, before it is clamped: given, or read from the picture. */
  let work: Rgb | undefined;
  /** The picture that was read, so the same one is not read twice. */
  let readFrom: string | undefined;
  /** Nothing is read before the browser says it is on the screen, where it can tell. */
  let isSeen = !win.IntersectionObserver;
  let state: AmbientState = "ink";
  let shown: { readonly text: Pair; readonly light: Pair } | undefined;
  /** Each change has a number: only the last one takes the transition away when it is over. */
  let change = 0;

  let canvas: { readonly context: CanvasRenderingContext2D } | undefined;
  function context(): CanvasRenderingContext2D | undefined {
    if (!canvas) {
      const element = doc.createElement("canvas");
      element.width = SAMPLE;
      element.height = SAMPLE;
      const made = element.getContext("2d", { willReadFrequently: true });
      if (!made) return undefined;
      canvas = { context: made };
    }
    return canvas.context;
  }

  /**
   * Any color the page can say: hex and rgb() are read here, the rest by the browser, on one pixel. A canvas that will not be
   * read (one a picture once tainted) is let go, and a fresh one is tried once.
   */
  function readColor(text: string): Rgb | undefined {
    const plain = parseColor(text);
    if (plain || text.trim() === "") return plain;
    for (let tries = 0; tries < 2; tries++) {
      const paint = context();
      if (!paint) return undefined;
      try {
        paint.clearRect(0, 0, 1, 1);
        paint.fillStyle = "transparent";
        paint.fillStyle = text;
        paint.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data;
        return a === 255 ? [r!, g!, b!] : undefined;
      } catch {
        canvas = undefined;
      }
    }
    return undefined;
  }

  /** The two grounds and the two inks, light and dark, as the page's look says them. */
  function grounds(): { readonly ground: readonly [Rgb, Rgb]; readonly ink: readonly [Rgb, Rgb] } | undefined {
    const style = win.getComputedStyle(root);
    const read = (token: string): [Rgb, Rgb] | undefined => {
      const [light, dark] = halves(style.getPropertyValue(token)).map(readColor);
      return light && dark ? [light, dark] : undefined;
    };
    const ground = read("--xpui-ground");
    const ink = read("--xpui-bone");
    return ground && ink ? { ground, ink } : undefined;
  }

  /**
   * Whether the browser lets the page read the picture: its own site, a `data:` or `blob:` address, or another site asked with
   * `crossorigin` (a picture that site refused would not have loaded at all). WebKit writes an error to the console for a
   * canvas it refuses to read, even when the page catches it, so a picture from another site is not tried.
   */
  function isReadable(image: HTMLImageElement, from: string): boolean {
    if (image.crossOrigin !== null) return true;
    try {
      const address = new URL(from, doc.baseURI);
      return address.protocol === "data:" || address.protocol === "blob:" || address.origin === win.location.origin;
    } catch {
      return false;
    }
  }

  /**
   * The picture's pixels, small. A picture from another site that does not allow it cannot be read: undefined, and no error.
   * A canvas that refused (a picture that went to another site on the way) is let go, so the next picture gets a clean one.
   */
  function sample(image: HTMLImageElement, from: string): Rgb | undefined {
    const paint = context();
    if (!paint || !isReadable(image, from)) return undefined;
    try {
      paint.clearRect(0, 0, SAMPLE, SAMPLE);
      paint.drawImage(image, 0, 0, SAMPLE, SAMPLE);
      return pick(paint.getImageData(0, 0, SAMPLE, SAMPLE).data);
    } catch {
      canvas = undefined;
      return undefined;
    }
  }

  function clear(): void {
    for (const half of HALVES) root.style.removeProperty(half);
    for (const light of lights) {
      light.removeAttribute(ON);
      for (const half of HALVES) light.style.removeProperty(half);
    }
    shown = undefined;
  }

  /**
   * Shows a color: the work's, or the house ink for none. `gently` is one change over the ambient time, which happens only
   * where someone can see it and has not asked for less movement; anything else lands at once.
   */
  function show(color: Rgb | undefined, gently: boolean): void {
    if (signal.aborted) return;
    work = color;
    if (forced.matches) {
      root.removeAttribute(RELIGHT);
      clear();
      state = "off";
      return;
    }
    const page = color && grounds();
    const pair = page
      ? ([0, 1].map((i) => {
          const text = textFor(color, page.ground[i]!) ?? page.ink[i]!;
          const glow = glowFor(color, page.ground[i]!);
          const strength = Math.round(glow.strength * 255).toString(16).padStart(2, "0");
          return { text: hex(text), light: `${hex(glow.color)}${strength === "ff" ? "" : strength}` };
        }) as [{ text: string; light: string }, { text: string; light: string }])
      : undefined;
    // the same colors again (read again, the same work in another size, the same color given twice): nothing changes
    const same = pair ? state === "lit" && shown?.text.light === pair[0].text && shown.text.dark === pair[1].text && shown.light.light === pair[0].light && shown.light.dark === pair[1].light : state === "ink";
    if (same) return;
    const wasMoving = root.hasAttribute(RELIGHT);
    const moves = gently && isSeen && !motion.reduced && doc.visibilityState !== "hidden";
    if (moves) root.setAttribute(RELIGHT, "");
    else root.removeAttribute(RELIGHT);
    if (!pair) {
      clear();
      state = "ink";
    } else {
      const [light, dark] = pair;
      shown = { text: { light: light.text, dark: dark.text }, light: { light: light.light, dark: dark.light } };
      root.style.setProperty(HALVES[0], light.text);
      root.style.setProperty(HALVES[1], dark.text);
      // the light that is out comes in with the new color, and the one that was on goes out. In the middle of a change, the
      // fainter of the two takes the new color: that is the smallest step anyone could see
      const faint = (one: HTMLElement): number => Number.parseFloat(win.getComputedStyle(one).opacity);
      const fainter = wasMoving && lights.length === 2 && lights.every((one) => Number.isFinite(faint(one))) ? (faint(lights[0]!) <= faint(lights[1]!) ? lights[0] : lights[1]) : undefined;
      const coming = fainter ?? lights.find((one) => !one.hasAttribute(ON)) ?? lights[0];
      if (coming) {
        coming.style.setProperty(HALVES[0], light.light);
        coming.style.setProperty(HALVES[1], dark.light);
        for (const one of lights) one.toggleAttribute(ON, one === coming);
      }
      state = "lit";
    }
    if (!moves) return;
    const mine = ++change;
    const running = [root, ...lights].flatMap((at) => at.getAnimations?.() ?? []);
    void Promise.allSettled(running.map((one) => one.finished)).then(() => {
      if (mine === change && !signal.aborted) root.removeAttribute(RELIGHT);
    });
  }

  function given(): Rgb | undefined {
    const text = root.getAttribute(GIVEN);
    return text === null ? undefined : readColor(text);
  }

  /** Reads the picture, once it is there and someone can see it. True when it did. */
  function look(): boolean {
    if (signal.aborted || forced.matches || given() || !picture || !isSeen) return false;
    if (!picture.complete || picture.naturalWidth === 0) return false; // its load event comes back here
    const from = picture.currentSrc || picture.src;
    if (from === readFrom) return false;
    readFrom = from;
    show(sample(picture, from), true);
    return true;
  }

  watchSeen(root, signal, (seen) => {
    isSeen = seen;
    look();
  });
  picture?.addEventListener("load", () => void look(), { signal });
  picture?.addEventListener(
    "error",
    () => {
      if (given()) return;
      readFrom = undefined;
      show(undefined, true);
    },
    { signal },
  );
  // less movement asked for in the middle of a change: it lands
  motion.onChange((reduced) => void (reduced && root.removeAttribute(RELIGHT)));
  // forced colors: off, and back on when they end
  const onForced = (): void => {
    if (forced.matches) return show(work, false);
    readFrom = undefined;
    if (given()) show(given(), false);
    else look();
  };
  forced.addEventListener("change", onForced, { signal });
  // a color given later, or taken away: the light changes to it, or goes back to the picture
  const asked = new MutationObserver(() => {
    const color = given();
    if (color) return show(color, true);
    readFrom = undefined;
    if (!look()) show(undefined, true);
  });
  asked.observe(root, { attributeFilter: [GIVEN] });
  // a look with other grounds: the same work, clamped again, at once
  const looks = new MutationObserver(() => void (work && show(work, false)));
  for (const at of new Set<Node>([doc.documentElement, root.getRootNode()])) looks.observe(at, { attributeFilter: ["data-xpui-look"], subtree: true });

  const swap = paints === "card" && picture ? swapOnPointer(root, picture, signal) : undefined;

  signal.addEventListener("abort", () => {
    asked.disconnect();
    looks.disconnect();
    root.removeAttribute(RELIGHT);
    clear();
    for (const light of made) light.remove();
    if (ownPair) root.removeAttribute(PAIR);
    canvas = undefined;
    state = "ink";
  });

  // a given color is there at once, with no change to watch; a picture waits until it is read
  if (given()) show(given(), false);
  else if (forced.matches) show(undefined, false);
  else look();

  return {
    state: (): AmbientState => state,
    /** What is shown: the work's color, and for each ground the text color and the light. Undefined while the house ink stands. */
    colors: (): { readonly work: string; readonly text: Pair; readonly light: Pair } | undefined => (shown && work ? { work: hex(work), ...shown } : undefined),
    /** Reads the picture again, for a page that changed it in a way the piece does not hear. */
    relight: (): void => {
      readFrom = undefined;
      look();
    },
    /** On the start page card: the other work, as a pointer coming onto the card would bring it. Anywhere else it does nothing. */
    swap: (): void => swap?.(),
  };
});
