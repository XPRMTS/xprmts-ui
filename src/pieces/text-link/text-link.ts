import { createSprings, type Springs } from "../../behaviours/springs.ts";
import { onTouch, type Point } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { createFilling, type Filling } from "./drop.ts";
import { blockAround, measureLines, type Lines } from "./lines.ts";
import { deepest, lineShape, type SeenLine } from "./swelling.ts";

export const defaults = {};

const STATE = "data-xpui-state";
/** The lines are drawn here, so the stylesheet leaves out its own. */
const DRAWN = "data-xpui-drawn";

interface Swell {
  readonly filling: Filling;
  readonly moves: Springs<"at" | "tail" | "up" | "given">;
  /** The line as the screen shows it. Nothing once it is gone. */
  line: SeenLine | undefined;
  draw(): void;
}

/** What a link puts into itself to draw its line. */
const DRAWING = "xpui-text-link__swellings";

/** Lower than this nothing is seen of it, and it can begin anywhere. */
const FLAT = 0.05;
/** The words may have been broken anew without anyone saying so. That long what was measured is believed. */
const FRESH_MS = 1000;

/** Whether words have changed. What a link draws, this one or any other in the same text, is none: two of them would wake each other without end. */
function isText({ target, addedNodes, removedNodes }: MutationRecord): boolean {
  const isDrawn = (node: Node): boolean => !!(node.nodeType === 1 ? (node as Element) : node.parentElement)?.closest(`.${DRAWING}`);
  const nodes = [...addedNodes, ...removedNodes];
  return !isDrawn(target) && !(nodes.length > 0 && nodes.every(isDrawn));
}

export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const words = root.querySelector<HTMLElement>(".xpui-text-link__words");
  // a link in a sentence may be mounted by the sentence around it
  const link = words?.parentElement ?? root;
  const page = link.ownerDocument;
  const view = page.defaultView;
  let isHeld = false;
  let over: Point | number | undefined; // a real pointer, or a share of the first line
  let on: number | undefined; // the line it points at
  let lines: Lines | undefined;
  let measured = -Infinity;
  let isWhole = false; // less movement, or at an angle: the line answers in one piece
  let host: HTMLElement | undefined; // in the page only while something of it is seen
  let watching: AbortController | undefined; // as long as the module draws the line
  let heard: Event | undefined; // the last move of a pointer on the link
  const swells: Swell[] = [];

  function show(): void {
    const state = isHeld ? "held" : over !== undefined ? (isWhole ? "near" : "over") : host?.isConnected ? "left" : "rest";
    if (!signal.aborted && link.getAttribute(STATE) !== state) link.setAttribute(STATE, state);
  }

  /** At rest nothing of it is in the page, and the line is the stylesheet's again: the same pixels. */
  function tidy(): void {
    if ((over !== undefined && !isWhole) || swells.some(({ moves: { now } }) => now.up > 0.01 || now.given > 0.01)) return;
    putAway();
    show();
  }

  function putAway(): void {
    watching?.abort();
    watching = undefined;
    host?.remove();
    link.removeAttribute(DRAWN);
  }

  /** A line of the stylesheet's is always as long as its words. One that is drawn has to be told when they change, or are broken anew. */
  function watch(around: HTMLElement): void {
    if (watching) return;
    watching = new AbortController();
    const { signal: until } = watching;
    let isFresh = false; // measured in this frame already
    let isAsked = false;
    // at once, so that no frame shows a line of the wrong length, and then not again before the next one, whoever writes into this text
    const again = (): void => {
      if (until.aborted) return;
      if (isFresh) return void (isAsked = true);
      isFresh = true;
      requestAnimationFrame(() => {
        isFresh = false;
        if (isAsked) again();
      });
      isAsked = false;
      measured = -Infinity;
      if (over === undefined || isHeld) measure();
      else follow();
    };
    const text = new view!.MutationObserver((changes) => void (changes.some(isText) && again()));
    text.observe(around, { childList: true, characterData: true, subtree: true });
    // not every engine tells of a typeface that comes, and the text around them can be as large as before. But the same words in one line have another width then
    const letters = page.createElement("span");
    letters.textContent = words!.textContent;
    letters.style.cssText = "position: absolute; visibility: hidden; white-space: nowrap; transform-origin: 0 0; scale: 0"; // made so small it makes no page wider, and has its width all the same
    host!.append(letters);
    let isFirst = true; // it tells the sizes that it finds as well
    const size = new view!.ResizeObserver(() => (isFirst ? (isFirst = false) : again()));
    for (const one of [letters, around]) size.observe(one);
    until.addEventListener("abort", () => {
      text.disconnect();
      size.disconnect();
      letters.remove();
    });
    // no browser says that a link which is taken off the page is left. But then the next move is not on it
    page.addEventListener("pointermove", (event) => typeof over === "object" && event !== heard && point(), { signal: until });
  }

  function makeSwell(): Swell {
    const filling = createFilling(page, signal);
    filling.canvas.className = "xpui-text-link__swelling";
    host!.append(filling.canvas);
    const draw = (): void => void (swell.line && lines && filling.fill([lineShape(swell.line, lines.type, moves.now)]));
    const moves = createSprings({ root, motion, signal }, { at: 0, tail: 0, up: 0, given: 0 }, () => {
      draw();
      tidy();
    });
    const swell: Swell = { filling, moves, line: undefined, draw };
    return swell;
  }

  /** Every line is drawn just where the browser had put it: it begins a background on a whole pixel of the screen, cuts it off on the one where its box ends, and leaves away less than half a pixel. */
  function lay({ lines: all, type, from, scale }: Lines): void {
    const fine = scale * (page.defaultView?.devicePixelRatio || 1);
    const origin = { x: (from.x / scale) * fine, y: (from.y / scale) * fine };
    all.forEach(({ left, right, top, bottom, room }, i) => {
      const [start, end] = [Math.round(origin.x + left * fine), Math.round(origin.x + right * fine)];
      const [high, low] = [Math.round(origin.y + top * fine), Math.round(origin.y + bottom * fine)];
      const full = (bottom - top) * fine;
      const thick = Math.max(1, Math.min(full % 1 < 0.5 ? Math.floor(full) : full, low - high));
      const swell = (swells[i] ??= makeSwell());
      swell.line = { width: end - start, thick, room: room * fine, fine };
      const isNew = swell.filling.place({ left: start, top: high, width: end - start, height: Math.ceil(Math.max(thick, deepest(swell.line, type))), from: origin, fine });
      if (isNew) swell.draw();
    });
    for (const swell of swells.splice(all.length)) {
      swell.line = undefined; // the words have fewer lines by now
      swell.filling.canvas.remove();
    }
    for (const { filling } of swells) filling.canvas.style.display = "";
  }

  function measure(): void {
    if (!words) return;
    if (!host) {
      host = page.createElement("span");
      host.className = DRAWING;
      host.ariaHidden = "true";
    }
    if (!host.isConnected) link.append(host);
    measured = performance.now();
    for (const { filling } of swells) filling.canvas.style.display = "none"; // what is measured has nothing in it
    lines = measureLines(words, host);
    if (!lines) return link.removeAttribute(DRAWN);
    lay(lines);
    link.setAttribute(DRAWN, "");
    watch(blockAround(words));
  }

  function follow(): void {
    if (over === undefined || isHeld) return;
    if (!motion.reduced && performance.now() - measured > FRESH_MS) measure();
    isWhole = motion.reduced || !lines;
    if (isWhole || !lines) {
      sink();
      return tidy();
    }
    show();
    const widthOf = (line: number): number => lines!.lines[line]!.right - lines!.lines[line]!.left;
    const { line, x } = typeof over === "number" ? { line: 0, x: over * widthOf(0) } : lines.placeOf(over);
    if (line !== on) sink(line);
    on = line;
    const { moves } = swells[line]!;
    if (moves.now.up < FLAT) moves.set({ at: x, tail: x });
    moves.to({ at: x }, springs.track);
    moves.to({ tail: x }, springs.settle);
    moves.to({ up: 1 }, springs.settle);
    for (const swell of swells) swell.moves.to({ given: 1 }, springs.settle); // every line gives
  }

  /** Back into the line, on every line but that one. Without one, the lines are whole again too. */
  function sink(but?: number, spring = springs.glide): void {
    swells.forEach(({ moves }, line) => line !== but && moves.to(but === undefined ? { up: 0, given: 0 } : { up: 0 }, spring));
    if (but === undefined) on = undefined;
  }

  function point(at?: Point | number): void {
    if (signal.aborted) return;
    if (at !== undefined && over === undefined) measured = -Infinity; // the page may have moved since the last one
    over = at;
    if (at !== undefined) return follow();
    sink();
    show();
    tidy();
  }

  function hold(down: boolean): void {
    isHeld = down;
    show();
    if (down) sink(undefined, springs.touch); // the block takes its place
    else follow();
  }

  onTouch(link, signal, { press: () => hold(true), release: () => hold(false) }, ["Enter"]);
  // After a tap WebKit keeps a mouse where the finger lifted. When the page scrolls a link under that spot, it hears that
  // mouse come, and nothing ever makes it leave. A mouse that is only where the last finger was is none, until one moves.
  let finger: Point | undefined;
  page.addEventListener("pointerup", ({ pointerType, clientX, clientY }) => void (pointerType === "touch" && (finger = { clientX, clientY })), { signal, capture: true, passive: true });
  for (const type of ["pointerenter", "pointermove"] as const) {
    link.addEventListener(type, (event) => {
      heard = event;
      if (event.pointerType === "touch") return;
      const { clientX, clientY } = event;
      if (finger?.clientX === clientX && finger.clientY === clientY) return;
      finger = undefined;
      point({ clientX, clientY });
    }, { signal });
  }
  for (const type of ["pointerleave", "pointercancel", "dragstart"] as const) link.addEventListener(type, () => point(), { signal });
  // the lines are somewhere else on the screen, or broken anew
  view?.addEventListener("scroll", () => (measured = -Infinity), { signal, capture: true, passive: true });
  view?.addEventListener("resize", () => lines && over !== undefined && !isWhole && measure(), { signal });
  motion.onChange(() => {
    measured = -Infinity;
    follow();
  });
  show();
  signal.addEventListener("abort", () => {
    putAway();
    link.removeAttribute(STATE);
  });

  return {
    /** Shows it as under a pointer this far along the first line, from 0 to 1, or no longer. A real pointer needs nothing of this. */
    point: (along: number | false = 0.5): void => point(along === false ? undefined : along),
    /** The block rises, as under Enter. Nothing is followed. */
    press: (): void => void (signal.aborted || hold(true)),
    /** And sinks again. */
    release: (): void => void (signal.aborted || hold(false)),
    /** As at rest, at once. */
    reset: (): void => {
      if (signal.aborted) return;
      over = undefined;
      hold(false);
      for (const { moves } of swells) moves.set({ up: 0, given: 0 });
      tidy();
    },
  };
});
