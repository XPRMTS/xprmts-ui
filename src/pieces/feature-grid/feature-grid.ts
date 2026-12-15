import { createSprings, type Springs } from "../../behaviours/springs.ts";
import { createMount, everyFrame } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { createMarker, type Marker } from "./marker.ts";

export const defaults = {
  /** How long one run takes, from its first frame to the still. */
  runMs: 2400,
};

/** A pointer that only passes over a cell starts nothing: it has to rest there this long. */
const REST_MS = 160;
/** The slice at the chosen cell's end, and the cut before it: a piece over 60px tall opens 4px. */
const SLICE = 7;
const GAP = 4;
const FOCUSABLE = "a[href], button, input, select, textarea, summary, [tabindex], [contenteditable]";

const PART = "xpui-feature-grid";
const CELL = `.${PART}__cell`;

/** Each grid on a page names its titles apart. */
let grids = 0;

const clamp = (value: number): number => Math.min(1, Math.max(0, value));
/** "0.1 0.5", or one share: a part that is wrong counts as there from the start, so the still is never lost. */
const shares = (text: string | null): number[] => (text ?? "").trim().split(/\s+/).map(Number).filter(Number.isFinite).map(clamp);

interface Typed {
  readonly from: number;
  readonly to: number;
  readonly text: string;
  readonly done: HTMLElement;
  readonly rest: HTMLElement;
  readonly caret: HTMLElement;
  /** Where the typing is in a field, the house caret marker on its edge. */
  readonly marker: Marker | undefined;
  shown: number;
}

interface Layers {
  readonly wall: HTMLElement;
  readonly slice: HTMLElement;
  readonly typed: Typed[];
  readonly waiting: Map<HTMLElement, number>;
  /** Ends what the copy draws by itself: the marker's springs. */
  readonly ends: AbortController;
  /** How far the run has come, 0 to 1. A run that is let go stops where it is, and goes on from there if it is chosen again. */
  share: number;
}

interface Cell {
  readonly li: HTMLElement;
  readonly springs: Springs<"wall">;
  width: number;
  layers?: Layers | undefined;
}

/**
 * A grid of features. Each cell holds a small working piece of its feature, written as its last frame. The cell someone looks at
 * (a pointer resting on it, the keyboard's focus, a tap) turns into the main block behind a straight wall, with the slice at its
 * end, and its piece runs once in a copy over the still. Only that cell runs, and only while it can be seen: every other cell has
 * no timer, frame or observer of its own.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const doc = root.ownerDocument;
  const view = doc.defaultView;
  const runMs = Math.min(20000, Math.max(200, Number(options.runMs) || defaults.runMs));
  const cells = new Map<HTMLElement, Cell>();

  /** What the script added to the markup, to put back. */
  const added: { el: HTMLElement; name: string }[] = [];
  const add = (el: HTMLElement, name: string, value: string): void => {
    if (el.hasAttribute(name)) return;
    el.setAttribute(name, value);
    added.push({ el, name });
  };
  let made = 0;
  const lis = (): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(CELL)];
  const stem = `${PART}-${++grids}`;
  for (const li of lis()) {
    if (li.querySelector(FOCUSABLE)) continue; // a cell with a link of its own is reached through it
    add(li, "tabindex", "0");
    const title = li.querySelector<HTMLElement>(`.${PART}__title`);
    if (!title) continue;
    const n = made++;
    add(title, "id", `${stem}-${n}`);
    add(li, "aria-labelledby", title.id);
    const text = li.querySelector<HTMLElement>(`.${PART}__text`);
    if (!text) continue;
    add(text, "id", `${stem}-${n}-text`); // a focused cell is read with its line, not only its name
    add(li, "aria-describedby", text.id);
  }

  let chosen: Cell | undefined;
  /** Ends what watches the chosen cell: the observer, the page's visibility, the run's frames. */
  let watch: AbortController | undefined;
  let run: AbortController | undefined;
  let hovered: HTMLElement | undefined;
  let rest: ReturnType<typeof setTimeout> | undefined;
  let chosenAtDown: Cell | undefined;

  const cellOf = (target: EventTarget | null): HTMLElement | undefined => {
    const li = (target as Element | null)?.closest?.(CELL) as HTMLElement | null | undefined;
    return li && root.contains(li) ? li : undefined;
  };

  function cellFor(li: HTMLElement): Cell {
    const known = cells.get(li);
    if (known) return known;
    const cell: Cell = { li, width: 1, springs: createSprings({ root, motion, signal }, { wall: 0 }, ({ wall }) => draw(cell, wall)) };
    cells.set(li, cell);
    return cell;
  }

  /** The wall on whole pixels, and the cut at the end opening as the wall comes up to it. */
  function draw(cell: Cell, wall: number): void {
    const { li, width } = cell;
    if (wall <= 0 && cell !== chosen) return teardown(cell);
    const open = clamp((wall * width - (width - SLICE - GAP)) / (SLICE + GAP));
    li.style.setProperty(`--${PART}-wall`, `${Math.round((1 - wall) * width)}px`);
    li.style.setProperty("--xpui-cut-slice", `${(SLICE * open).toFixed(2)}px`);
    li.style.setProperty("--xpui-cut-gap", `${(GAP * open).toFixed(2)}px`);
  }

  function build(cell: Cell): Layers {
    const { li } = cell;
    const face = li.querySelector<HTMLElement>(`.${PART}__face`);
    const wall = doc.createElement("div");
    wall.className = `${PART}__wall`;
    wall.setAttribute("aria-hidden", "true");
    wall.setAttribute("inert", "");
    const copy = doc.createElement("div");
    copy.className = `${PART}__face ${PART}__run xpui-cut__block`;
    for (const child of face ? [...face.children] : []) copy.append(child.cloneNode(true));
    for (const named of copy.querySelectorAll("[id]")) named.removeAttribute("id");
    wall.append(copy);
    const slice = doc.createElement("div");
    slice.className = `${PART}__slice xpui-cut__slice`;
    slice.setAttribute("aria-hidden", "true");
    li.append(wall, slice);
    const layers: Layers = { wall, slice, typed: [], waiting: new Map(), ends: new AbortController(), share: 1 };
    if (motion.reduced) return layers; // the still, at once
    layers.share = 0;
    for (const el of copy.querySelectorAll<HTMLElement>("[data-xpui-types]")) {
      const [from = 0, to = from] = shares(el.getAttribute("data-xpui-types"));
      const span = (name: string): HTMLElement => {
        const one = doc.createElement("span");
        one.className = `${PART}__${name}`;
        return one;
      };
      const [done, caret, rest] = [span("typed"), span("caret"), span("untyped")];
      const field = el.closest<HTMLElement>(`.${PART}__field`);
      const marker = field ? createMarker({ root, motion, signal: layers.ends.signal }, field, caret) : undefined;
      const typed: Typed = { from, to: Math.max(from, to), text: el.textContent ?? "", done, caret, rest, marker, shown: -1 };
      el.replaceChildren(typed.done, typed.caret, typed.rest); // all of it is still laid out, so no line breaks anywhere else
      layers.typed.push(typed);
    }
    for (const el of copy.querySelectorAll<HTMLElement>("[data-xpui-at]")) {
      el.setAttribute("data-xpui-waits", "");
      layers.waiting.set(el, shares(el.getAttribute("data-xpui-at"))[0] ?? 0);
    }
    frame(layers);
    return layers;
  }

  /** One value drives every part: what is typed, what has come in, where the caret stands. */
  function frame(layers: Layers): void {
    const { share } = layers;
    let caret: Typed | undefined;
    const moved = new Set<Typed>();
    for (const typed of layers.typed) {
      const shown = Math.round(clamp((share - typed.from) / Math.max(0.001, typed.to - typed.from)) * typed.text.length);
      if (shown !== typed.shown) {
        typed.shown = shown;
        typed.done.textContent = typed.text.slice(0, shown);
        typed.rest.textContent = typed.text.slice(shown);
        moved.add(typed);
      }
      if (share >= typed.from) caret = typed;
    }
    for (const typed of layers.typed) {
      const on = typed === caret && share < 1;
      const was = typed.caret.hasAttribute("data-xpui-on");
      typed.caret.toggleAttribute("data-xpui-on", on);
      typed.marker?.show(on);
      if (on && (!was || moved.has(typed))) typed.marker?.measure();
    }
    for (const [el, at] of layers.waiting) {
      if (share < at) continue;
      el.removeAttribute("data-xpui-waits");
      layers.waiting.delete(el);
    }
  }

  function teardown(cell: Cell): void {
    if (cell === chosen) stopWatching();
    const { li, layers } = cell;
    if (!layers) return;
    layers.ends.abort();
    layers.wall.remove();
    layers.slice.remove();
    cell.layers = undefined;
    for (const name of [`--${PART}-wall`, "--xpui-cut-slice", "--xpui-cut-gap"]) li.style.removeProperty(name);
    if (li.getAttribute("style") === "") li.removeAttribute("style"); // what the browser leaves when the last property goes
  }

  function play(cell: Cell): void {
    const layers = cell.layers;
    if (!layers || layers.share >= 1) return;
    run = new AbortController();
    const ends = run.signal;
    everyFrame((seconds) => {
      layers.share = motion.reduced ? 1 : clamp(layers.share + (seconds * 1000) / runMs);
      frame(layers);
      if (layers.share < 1) return true;
      run = undefined;
      return false;
    }, ends);
  }

  function stopWatching(): void {
    watch?.abort();
    watch = undefined;
    run?.abort();
    run = undefined;
  }

  function choose(li: HTMLElement): void {
    if (chosen?.li === li) return;
    if (chosen) letGo(false);
    const cell = cellFor(li);
    chosen = cell;
    cell.width = Math.max(1, li.offsetWidth); // its own pixels: the rectangle on the screen is scaled with a scaled page
    cell.layers ??= build(cell);
    li.setAttribute("data-xpui-chosen", "");
    // while it is chosen, and no longer: when it can't be seen it stops, at once
    watch = new AbortController();
    const life = watch.signal;
    const Seen = view?.IntersectionObserver;
    if (Seen) {
      const seen = new Seen((entries) => {
        for (const entry of entries) if (entry.target === li && !entry.isIntersecting && chosen === cell) letGo(true);
      });
      seen.observe(li);
      life.addEventListener("abort", () => seen.disconnect());
    }
    doc.addEventListener("visibilitychange", () => void (doc.visibilityState === "hidden" && chosen === cell && letGo(true)), { signal: life });
    if (motion.reduced) cell.springs.set({ wall: 1 });
    else cell.springs.to({ wall: 1 }, springs.turn, { wall: cell.width });
    play(cell);
  }

  /** The wall goes back and uncovers the still. `atOnce` where nobody can see it go. */
  function letGo(atOnce: boolean): void {
    const cell = chosen;
    if (!cell) return;
    stopWatching();
    chosen = undefined;
    cell.li.removeAttribute("data-xpui-chosen");
    if (atOnce || motion.reduced) cell.springs.set({ wall: 0 });
    else cell.springs.to({ wall: 0 }, springs.turn, { wall: cell.width });
  }

  const clearRest = (): void => {
    if (rest !== undefined) clearTimeout(rest);
    rest = undefined;
  };
  const isHand = (event: Event): boolean => {
    const type = (event as PointerEvent).pointerType;
    return type === "mouse" || type === "pen";
  };
  const hasFocus = (li: HTMLElement): boolean => li.contains(doc.activeElement);

  root.addEventListener("pointerover", (event) => {
    if (!isHand(event)) return;
    const li = cellOf(event.target);
    if (li === hovered) return;
    hovered = li;
    clearRest();
    if (li && li !== chosen?.li) rest = setTimeout(() => ((rest = undefined), choose(li)), REST_MS);
  }, { signal });
  root.addEventListener("pointerout", (event) => {
    if (!isHand(event)) return;
    const from = cellOf(event.target);
    if (!from || cellOf((event as PointerEvent).relatedTarget) === from) return;
    if (hovered === from) hovered = undefined;
    clearRest();
    if (chosen?.li !== from || hasFocus(from)) return;
    letGo(false);
    // the keyboard's cell is lit again, once the pointer has rested outside it: a pointer that only crosses on into another cell clears this
    rest = setTimeout(() => {
      rest = undefined;
      const focused = cellOf(doc.activeElement);
      if (focused) choose(focused);
    }, REST_MS);
  }, { signal });
  root.addEventListener("focusin", (event) => {
    const li = cellOf(event.target);
    if (li) choose(li);
  }, { signal });
  root.addEventListener("focusout", (event) => {
    const from = cellOf(event.target);
    if (!from || cellOf((event as FocusEvent).relatedTarget) === from) return;
    if (chosen?.li === from && hovered !== from) letGo(false);
  }, { signal });
  // a finger: what happens hangs on the click. A tap on the cell that is chosen already changes nothing
  root.addEventListener("pointerdown", () => void (chosenAtDown = chosen), { signal });
  root.addEventListener("click", (event) => {
    const li = cellOf(event.target);
    if (li && chosenAtDown?.li !== li) choose(li);
  }, { signal });
  motion.onChange((reduced) => {
    if (!reduced || !chosen?.layers) return;
    chosen.layers.share = 1;
    frame(chosen.layers);
  });

  signal.addEventListener("abort", () => {
    clearRest();
    stopWatching();
    chosen = undefined;
    for (const cell of cells.values()) {
      cell.li.removeAttribute("data-xpui-chosen");
      teardown(cell);
    }
    for (const { el, name } of added) el.removeAttribute(name);
  });

  return {
    /** Shows a cell running, as if someone looked at it, or lets go with `null`. A cell that can't be seen is let go at once. */
    choose(index: number | null): void {
      const li = index === null ? undefined : lis()[index];
      if (li) choose(li);
      else letGo(false);
    },
    /** The cell that is chosen, or -1. */
    get chosen(): number {
      return chosen ? lis().indexOf(chosen.li) : -1;
    },
  };
});
