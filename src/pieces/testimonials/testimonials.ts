import { createTurn } from "../../behaviours/turn.ts";
import { defineSpring, springLimits } from "../../core/spring.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

export const defaults = {};

/** On the root after someone has chosen a voice: `detail.index`, from 0. */
export const SHOWN = "xpui-testimonials-shown";

/** Where the focus goes from a slice on a key, or `undefined` for a key that is not ours. Arrows move the focus only, and do not wrap. */
export function nextSlice(key: string, at: number, count: number): number | undefined {
  const last = count - 1;
  const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: last, PageDown: at + 7, PageUp: at - 7 }[key];
  return to === undefined ? undefined : Math.min(last, Math.max(0, to));
}

/** The scroll of the column that shows the whole of one slice, moved as little as it can be. */
export function inView(scrolled: number, seen: number, top: number, height: number): number {
  if (top < scrolled) return Math.max(0, top);
  if (top + height > scrolled + seen) return top + height - seen;
  return scrolled;
}

/**
 * The wall may turn back once it has passed the last letter: what is still uncovered beyond it is the voice's own room, where
 * nothing stands. `room` is that room in pixels, `width` the stage's.
 */
export const turnsAt = (width: number, room: number): number => (width > 0 && room > 1 ? Math.min(1, 1 - (room - 1) / width) : 1);

/**
 * The way home of the wall, the stiffest spring there is. The way across is as long as the stage is wide, and the nearest word
 * stays under the wall for its whole pass; on a wide stage that was over 400 ms, and no word stays under it for more than 380.
 */
export const HOME = defineSpring(springLimits.stiffness.max, 1);

let made = 0;

/**
 * One voice stands on the stage. Choose another and its colour runs out of its slice across the stage as one hard wall, with
 * that voice already standing in it; once the wall has passed every word of the old voice, the new one is under it, and the colour
 * goes back into the slice. Nothing changes by itself.
 *
 * Three numbers: `lit`, what is chosen; `wall`, the voice the wall carries; `shown`, the voice on the stage. The wall's voice is
 * changed only while no wall is out, and the stage's only while the wall covers it, so every word comes and goes along the edge.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const page = root.ownerDocument;
  const stage = root.querySelector<HTMLElement>(".xpui-testimonials__stage");
  const column = root.querySelector<HTMLElement>(".xpui-testimonials__column");
  const voices = [...root.querySelectorAll<HTMLElement>(".xpui-testimonials__voice")];
  const slices = [...root.querySelectorAll<HTMLElement>(".xpui-testimonials__slice")];
  const count = Math.min(voices.length, slices.length);
  if (!stage || !column || count === 0) return { show: () => {}, lit: () => 0 };

  // what the markup had, so that destroy() puts it back. The slices keep the choice they have now: their tabindex and aria-selected stay
  const had = (element: HTMLElement, names: readonly string[]) => [element, names.map((name) => [name, element.getAttribute(name)] as const)] as const;
  const kept = [
    ...voices.map((voice) => had(voice, ["id", "role", "tabindex", "aria-labelledby"])),
    ...slices.map((slice) => had(slice, ["id", "aria-controls"])),
  ];
  const key = `xpui-testimonials-${++made}`;
  for (let i = 0; i < count; i++) {
    const [voice, slice] = [voices[i]!, slices[i]!];
    voice.id ||= `${key}-voice-${i}`;
    slice.id ||= `${key}-slice-${i}`;
    voice.setAttribute("role", "tabpanel");
    voice.setAttribute("tabindex", "0");
    voice.setAttribute("aria-labelledby", slice.id);
    slice.setAttribute("aria-controls", voice.id);
  }

  // the wall: the same voices again, in the colour's ink, where the real ones stand. Never read, never reached
  const wall = page.createElement("div");
  wall.className = "xpui-testimonials__wall";
  wall.setAttribute("aria-hidden", "true");
  wall.inert = true;
  const copies = page.createElement("div");
  copies.className = "xpui-testimonials__voices";
  const copied = voices.slice(0, count).map((voice) => {
    const copy = voice.cloneNode(true) as HTMLElement;
    for (const name of ["id", "role", "tabindex", "aria-labelledby"]) copy.removeAttribute(name);
    copies.append(copy);
    return copy;
  });
  wall.append(copies);
  stage.append(wall);

  const chosen = slices.slice(0, count).findIndex((slice) => slice.getAttribute("aria-selected") === "true");
  let lit = Math.max(0, chosen);
  let carried = lit;
  let shown = lit;
  let width = 0;

  const mark = (list: readonly HTMLElement[], at: number): void => list.forEach((element, i) => element.toggleAttribute("data-xpui-shown", i === at));
  function select(): void {
    slices.slice(0, count).forEach((slice, i) => {
      slice.setAttribute("aria-selected", String(i === lit));
      slice.setAttribute("tabindex", i === lit ? "0" : "-1");
    });
    root.setAttribute("data-xpui-joins", count === 1 ? "both" : lit === 0 ? "first" : lit === count - 1 ? "last" : "");
  }
  function keep(at: number): void {
    const slice = slices[at]!;
    const top = inView(column!.scrollTop, column!.clientHeight, slice.offsetTop, slice.offsetHeight);
    if (top !== column!.scrollTop) column!.scrollTop = top;
  }

  function room(): number {
    const view = page.defaultView;
    if (!view) return 0;
    const own = (element: HTMLElement, name: "paddingInlineStart" | "borderInlineStartWidth"): number => parseFloat(view.getComputedStyle(element)[name]) || 0;
    // the voice with the least room decides: its first letters stand nearest the edge, at the swap and as the next one
    return own(stage!, "borderInlineStartWidth") + Math.min(...voices.slice(0, count).map((voice) => own(voice, "paddingInlineStart")));
  }

  // every word of the old voice is under the colour before the stage changes its voice, and the colour goes home
  const turn = createTurn({ root, motion, signal }, {
    property: "--xpui-testimonials-wall",
    spring: springs.touch,
    home: HOME,
    // layout pixels, as the voice's padding is: a scaled parent changes what getBoundingClientRect says, not these
    width: () => (width = stage.offsetWidth || 0),
    // the last letter the wall passes stands at the inline start: the stage's border and the voice's padding are all the room it has
    covered: () => turnsAt(width, room()),
    begin: () => mark(copied, (carried = lit)), // the wall's voice is changed only while no wall is out
    swap: () => mark(voices, (shown = lit)),
    due: () => lit !== shown, // chosen again while it went home
  });

  function show(at: number): void {
    const to = Math.min(count - 1, Math.max(0, Math.round(at)));
    if (!Number.isFinite(to) || to === lit) return;
    lit = to;
    select();
    keep(lit);
    turn.cover();
    root.dispatchEvent(new CustomEvent(SHOWN, { bubbles: true, detail: { index: lit } }));
  }

  column.addEventListener(
    "click",
    (event) => {
      const at = slices.indexOf((event.target as Element).closest?.(".xpui-testimonials__slice") as HTMLElement);
      if (at >= 0 && at < count) show(at);
    },
    { signal },
  );
  column.addEventListener(
    "keydown",
    (event) => {
      const at = slices.indexOf(page.activeElement as HTMLElement);
      if (at < 0 || at >= count || event.altKey || event.ctrlKey || event.metaKey) return;
      const to = nextSlice(event.key, at, count);
      if (to === undefined) return;
      event.preventDefault();
      slices[to]!.focus({ preventScroll: true });
      keep(to);
    },
    { signal },
  );
  mark(voices, shown);
  mark(copied, carried);
  select();
  root.setAttribute("data-xpui-on", "");
  keep(lit);
  // a piece that was hidden, or not yet in the page, had no column to scroll: the chosen slice is brought into view when it gets a
  // height, and only then. Any other change of size leaves the column where the reader or the focus put it
  let high = column.clientHeight;
  const Watcher = page.defaultView?.ResizeObserver;
  const sized = Watcher && new Watcher(() => {
    const before = high;
    high = column.clientHeight;
    if (before === 0 && high > 0) keep(lit);
  });
  sized?.observe(column);

  signal.addEventListener("abort", () => {
    sized?.disconnect();
    wall.remove();
    for (const name of ["data-xpui-on", "data-xpui-joins"]) root.removeAttribute(name);
    for (const voice of voices) voice.removeAttribute("data-xpui-shown");
    for (const [element, attributes] of kept)
      for (const [name, value] of attributes) value === null ? element.removeAttribute(name) : element.setAttribute(name, value);
  });

  return {
    /** Shows another voice, from 0, as a press on its slice would. */
    show,
    /** The voice that is chosen, from 0. */
    lit: (): number => lit,
  };
});
