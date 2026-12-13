import type { PieceContext } from "../core/runtime/index.ts";
import { springs } from "../tokens/motion.ts";
import { along, pointAt, type Edge } from "./caret-shape.ts";
import { pointIn } from "./point.ts";
import { createSprings } from "./springs.ts";

/** One line of the list, counted from the top of what scrolls. */
export interface ListRow {
  /** What goes while it is only partly in sight, all at once: the words of the row, not a highlight behind them. */
  readonly words: HTMLElement;
  readonly top: number;
  readonly height: number;
  /** From the row's edge to its letters, above and below. */
  readonly pad: number;
  /** A title: the list never comes to rest on it, without the row that follows. */
  readonly leads?: boolean;
}

export interface ScrollPlace {
  /** Brings a row clear of both ends, softly, or `now`. One that is clear already moves nothing. */
  show(row: Pick<ListRow, "top" | "height">, now?: boolean): void;
  /** Back to the beginning, at once. */
  reset(): void;
  /** The highlight has moved or the rows have: the words that an end of the list would cut are hidden whole. */
  fade(): void;
  /** Something has changed that no event tells: measure again. */
  measure(): void;
  /** Takes it away and gives the browser its own bar back, also before the signal does. */
  detach(): void;
}

export interface ScrollPlaceOptions {
  /** The panel whose edge it is drawn in: an element around the list, with a position and a border. */
  readonly edge: HTMLElement;
  /** How high the list is going to be, where its height moves. Then the mark goes there at once, and not after every step of the way. */
  readonly room?: () => number;
  /** The lines, in their order. With them the list comes to rest on whole ones, and no word is ever seen cut. */
  readonly rows?: () => readonly ListRow[];
  /** Where the highlight is, counted as the rows are. Nothing uses it any more: the list is cut hard at its ends, and no fade has to keep off the highlight. */
  readonly highlight?: () => { readonly top: number; readonly height: number } | undefined;
  /** The list has moved: by hand, or settling after that. Then a choice should stay in sight. Or not by hand, on its way to a row that `show` was asked for. */
  readonly onScroll?: (byHand: boolean) => void;
}

/** A row that is reached by key stands this far clear of either end, so the edge of the next one shows that more follows. */
export const FADE = 24;

/** How much thicker the edge gets at its thickest, in px, and how much of that there is while the list stands, moves and is pointed at. */
const DEEP = 5;
const STANDS = 0.4;
const MOVES = 0.8;
/** How long the edge takes to get thick on either side: longer the flatter it is, as at the caret. */
const SLOPE = 30;
const FLAT_SLOPE = 48;
/** The shortest mark, and one that can still be taken hold of. */
const LEAST = 36;
/** How far outside the edge a pointer takes hold of it. */
const OUTSIDE = 7;
/** How long after the last step of a scroll it still counts as moving, and when the hand has stopped. */
const STILL_MS = 650;
const STOPPED_MS = 90;
/** This close to where it came from, the list goes back there: someone has only touched the wheel. */
const TOUCHED = 8;
/** A stop this close to the beginning or the end is the beginning or the end. */
const NEAR = 12;

const clamp = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));
/** Round at both ends: neither where it leaves the line nor where it is thickest is there a corner to be seen. */
const round = (share: number): number => share ** 3 * (share * (share * 6 - 15) + 10);

/** How long the mark is and where it begins, on a track of this length. */
export function markOn(track: number, { all, room, at }: { readonly all: number; readonly room: number; readonly at: number }): { readonly from: number; readonly size: number } {
  const size = Math.min(track, Math.max(LEAST, (track * room) / all));
  return { from: (track - size) * clamp(at / (all - room), 0, 1), size };
}

/** Where a list may come to rest: with a whole row at its top or at its foot, and never with a title at the foot that has no row under it. */
export function stopsOf(rows: readonly Pick<ListRow, "top" | "height" | "pad" | "leads">[], room: number, most: number): number[] {
  const isAlone = (foot: number): boolean => rows.some(({ top, pad, leads }, i) => leads && foot > top + pad && foot < (rows[i + 1] ? rows[i + 1]!.top + rows[i + 1]!.height - 1 : Infinity));
  const all = rows.flatMap(({ top, height }) => [top, top + height - room]);
  return [0, ...all.filter((stop) => stop > NEAR && stop < most - NEAR && !isAlone(stop + room)).sort((a, b) => a - b), most];
}

/** The stop to settle on: always the next one the way the hand went, so that it arrives and is never pulled back. Only after hardly a movement it is the one it came from. */
export function settleAt(stops: readonly number[], at: number, way: number, came: number): number {
  if (Math.abs(at - came) <= TOUCHED && stops.some((stop) => Math.abs(stop - came) < 1)) return came;
  return (way < 0 ? [...stops].reverse().find((stop) => stop <= at + 1) : stops.find((stop) => stop >= at - 1)) ?? at;
}

/** Whether a row's words are seen: all of them, or none as soon as a letter would be cut. Never a share in between. */
export function seenOf({ top, height, pad }: Pick<ListRow, "top" | "height" | "pad">, from: number, to: number): 0 | 1 {
  return Math.min(top + pad - from, to - top - height + pad) > 0 ? 1 : 0;
}

/**
 * The outline of the swelling, as one closed curve to be filled: along the outer side of the edge, back along its inner side,
 * and through the corners of the panel where it gets that far. `write` gives the point that is `deep` inside the edge.
 */
function swellingOf({ start, first, last, end }: Readonly<Record<"start" | "first" | "last" | "end", number>>, outer: number, inner: (high: number) => number, write: (way: number, deep: number) => readonly [x: number, y: number]): string {
  const steps = Math.max(4, Math.ceil((end - start) / 3));
  const ways = Array.from({ length: steps + 1 }, (_, i) => start + ((end - start) * i) / steps);
  const high = (way: number): number => round(clamp((way - start) / (first - start), 0, 1)) * round(clamp((end - way) / (end - last), 0, 1));
  const say = ([x, y]: readonly [number, number]): string => `${x.toFixed(3)} ${y.toFixed(3)}`;
  const back = ways.reverse().map((way) => write(way, inner(high(way))));
  // every point pulls the curve, and it passes between two of them: no line in it has a corner
  const curve = back.slice(1, -1).map((point, i) => {
    const next = back[i + 2]!;
    return `Q${say(point)} ${say(i === back.length - 3 ? next : [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2])}`;
  });
  return `M${[...ways].reverse().map((way) => say(write(way, outer))).join("L")}L${say(back[0]!)}${curve.join("")}Z`;
}

interface Drawing {
  /** The ground and the panel's line under the swelling, filled to the same outline. */
  readonly under: readonly SVGPathElement[];
  /** The colour on top: only what the swelling adds to the line, in one flat colour. */
  readonly ink: SVGPathElement;
  readonly svg: SVGSVGElement;
}

/** Filled and not cut out, so every pixel on its edge gets its share: the ground, the panel's own line, and the ink over both. */
function drawIn(mark: HTMLElement): Drawing {
  const svg = <Name extends keyof SVGElementTagNameMap>(name: Name, says: Readonly<Record<string, string>>): SVGElementTagNameMap[Name] => {
    const made = mark.ownerDocument.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(says)) made.setAttribute(key, value);
    return made;
  };
  const all = svg("svg", { width: "100%", height: "100%" });
  all.style.setProperty("position", "absolute");
  const [surface, line, ink] = ["var(--xpui-surface)", "var(--xpui-line-2)", "currentColor"].map((fill) => {
    const shape = svg("path", {});
    shape.style.setProperty("fill", fill);
    return shape;
  }) as [SVGPathElement, SVGPathElement, SVGPathElement];
  all.append(surface, line, ink);
  mark.append(all);
  return { under: [surface, line], ink, svg: all };
}

/**
 * Where one is in a list that scrolls, shown by the panel's own edge: beside the part that is in sight it is thicker, as the
 * edge of a field is at the caret. It takes no room, so the rows are as wide as without it. While the list moves it
 * swells and takes the accent, with a hard edge and no light around it, then cools back into a quiet edge that still
 * says where and how much. It can be taken hold of.
 *
 * The list is cut hard at its ends, and no word is faded. Once the hand has stopped it settles on whole rows. The scrolling stays
 * the browser's own; only its bar is hidden, and only while this is there. In forced colours nothing is drawn and the system's bar is back.
 */
export function attachScrollPlace({ root, motion, signal }: Pick<PieceContext<object>, "root" | "motion" | "signal">, list: HTMLElement, { edge: panel, room, rows, onScroll }: ScrollPlaceOptions): ScrollPlace {
  const page = list.ownerDocument;
  const view = page.defaultView!;
  const life = new AbortController();
  const own = AbortSignal.any([signal, life.signal]);
  const forced = view.matchMedia("(forced-colors: active)");

  const host = page.createElement("span");
  host.className = "xpui-scroll-place";
  host.ariaHidden = "true";
  const dress = (element: HTMLElement, styles: Readonly<Record<string, string>>): void => {
    for (const [name, value] of Object.entries(styles)) element.style.setProperty(name, value);
  };
  dress(host, { position: "absolute", "pointer-events": "none", "z-index": "1" });
  const mark = page.createElement("span");
  const grip = page.createElement("span");
  dress(mark, { position: "absolute", inset: "0", overflow: "hidden", visibility: "hidden" });
  dress(grip, { position: "absolute", "pointer-events": "auto", display: "none" });
  let drawing: Drawing | undefined; // nothing of it is in the page before the list is

  let edge: Edge = { width: 0, height: 0, radius: 0 }; // lying on its side: its width is the panel's height
  let line = 1;
  let fine = 1; // pixels of the screen in one of the page
  let shift = 0; // from the edge as it is counted to the pixel that it is drawn on
  let isLeft = false;
  let track: readonly [from: number, to: number] = [0, 0];
  let here = { from: 0, size: 0 };
  let scrolls = false;
  let isSeen = false;
  let isMoving = false;
  let isOver = false;
  let held: number | undefined; // where in the mark the pointer has hold of it
  let still: ReturnType<typeof setTimeout> | undefined;
  let stopped: ReturnType<typeof setTimeout> | undefined;
  let isTouched = false;
  let way = 0; // which way the hand last went
  let last = 0; // where the list was then
  let came: number | undefined; // and before the hand took it
  let ours: number | undefined; // where this has put the list itself
  let goal: number | undefined; // and where it takes it
  let isShowing = false; // to a row that was asked for, and not to settle
  const seen = new Map<HTMLElement, string>(); // the words that are not all there

  const moves = createSprings({ root, motion, signal: own }, { from: 0, to: 0, up: 0 }, ({ from, to, up }) => {
    const heat = clamp((up - STANDS) / (MOVES - STANDS), 0, 1);
    mark.style.setProperty("visibility", up > 0.01 ? "visible" : "hidden");
    if (up <= 0.01 || !drawing) return;
    const slope = SLOPE + (FLAT_SLOPE - SLOPE) * (1 - clamp(up / MOVES, 0, 1));
    const middle = (from + to) / 2;
    const [first, last] = [Math.min(middle, from + slope / 2), Math.max(middle, to - slope / 2)]; // all of its strength between these two
    const [start, end] = [first - slope, last + slope];
    // a little over the outer side: there the box's own corner cuts it, on the same pixels as the panel's
    const place = (way: number, deep: number): readonly [number, number] => {
      const [y, x] = pointAt(edge, way, deep);
      return [isLeft ? x : edge.height - x, y];
    };
    const path = swellingOf({ start, first, last, end }, -1, (high) => line + shift + DEEP * up * high, place);
    for (const shape of drawing.under) shape.setAttribute("d", path);
    // only what is added to the line has the ink: where there is none, the line is the line
    drawing.ink.setAttribute("d", swellingOf({ start, first, last, end }, line + shift, (high) => line + shift + DEEP * up * high, place));
    // it has the colour of the edge where it comes out of it, and takes the accent as it swells
    const quiet = `color-mix(in srgb, var(--xpui-bone-2) ${(clamp(up, 0, STANDS) * 100).toFixed(1)}%, transparent)`;
    const ink = `color-mix(in srgb, var(--xpui-accent) ${(heat * 100).toFixed(1)}%, ${quiet})`;
    drawing.svg.style.setProperty("color", ink);
  });

  /** How thick it is wanted. It comes quicker than it goes. */
  function swell(): void {
    const wanted = !scrolls ? 0 : isOver || held !== undefined ? 1 : isMoving ? MOVES : STANDS;
    const up = Math.floor(wanted * DEEP * fine + 0.01) / fine / DEEP; // its inner side stands on a pixel
    moves.to({ up }, up > moves.now.up ? springs.settle : springs.glide, { up: DEEP });
  }

  /** Words that an end of the list would cut are not shown. The rows themselves are cut hard, with no mask over them. */
  function fade(): void {
    if (!drawing || !isSeen) return;
    const { scrollTop: at, clientHeight } = list;
    const all = rows?.() ?? [];
    for (const row of all) {
      const opacity = seenOf(row, at, at + clientHeight) ? "" : "0";
      if ((seen.get(row.words) ?? "") === opacity) continue;
      if (opacity) seen.set(row.words, opacity);
      else seen.delete(row.words);
      row.words.style.setProperty("opacity", opacity);
    }
  }

  /** Lays the drawing over the panel's edge, to the fraction of a pixel. */
  function lay(): void {
    const style = view.getComputedStyle(panel);
    const seen = panel.getBoundingClientRect();
    const was = host.getBoundingClientRect();
    const { x, y, width, height } = pointIn(panel, { clientX: was.left, clientY: was.top });
    dress(host, { left: `${(parseFloat(host.style.left) || 0) - x}px`, top: `${(parseFloat(host.style.top) || 0) - y}px`, width: `${width}px`, height: `${height}px` });
    isLeft = style.direction === "rtl";
    edge = { width: height, height: width, radius: Math.min(parseFloat(style.borderTopRightRadius) || 0, width / 2, height / 2) };
    mark.style.setProperty("border-radius", style.borderTopRightRadius);
    const [near, far] = isLeft ? ["left", "right"] : ["right", "left"];
    line = parseFloat(isLeft ? style.borderLeftWidth : style.borderRightWidth) || 0;
    fine = view.devicePixelRatio || 1;
    const onPixel = (at: number): number => Math.round(at * fine) / fine;
    shift = isLeft ? onPixel(seen.left) - seen.left : seen.right - onPixel(seen.right);

    const box = list.getBoundingClientRect();
    const [start, end] = [pointIn(panel, { clientX: box.left, clientY: box.top }), pointIn(panel, { clientX: box.right, clientY: box.bottom })];
    const bottom = Math.min(height, start.y + (room?.() ?? end.y - start.y));
    track = [along(edge, clamp(start.y, 0, height)), along(edge, bottom)];
    const beside = Math.max(line + DEEP, isLeft ? start.x : width - end.x); // up to the rows, never over them
    dress(grip, { [near]: `-${OUTSIDE}px`, [far]: "auto", width: `${beside + OUTSIDE}px`, top: `${start.y}px`, height: `${Math.max(0, bottom - start.y)}px` });
  }

  /** Where it belongs now. The end that goes first is quick and the other comes after it: that is its weight. */
  function follow(): void {
    fade();
    const { scrollTop, scrollHeight, clientHeight } = list;
    const tall = room?.() ?? clientHeight;
    const was = scrolls;
    scrolls = clientHeight > 0 && scrollHeight > clientHeight + 1 && scrollHeight > tall + 1;
    grip.style.setProperty("display", scrolls ? "block" : "none");
    if (scrolls) {
      here = markOn(track[1] - track[0], { all: scrollHeight, room: tall, at: held === undefined ? scrollTop : (goal ?? scrollTop) });
      const [from, to] = [track[0] + here.from, track[0] + here.from + here.size];
      if (!was && moves.now.up < 0.05) moves.set({ from, to }); // it begins where it belongs, and does not come from somewhere
      const [first, second] = held === undefined ? [springs.track, springs.settle] : [springs.track, springs.track];
      moves.to({ from }, from < moves.now.from ? first : second, { from: 1 });
      moves.to({ to }, to > moves.now.to ? first : second, { to: 1 });
    } else {
      isOver = false;
      held = undefined;
    }
    swell();
  }

  // ---- moving the list: to a row, or onto whole ones once the hand has stopped
  const most = (): number => Math.max(0, list.scrollHeight - (room?.() ?? list.clientHeight));
  const glide = createSprings({ root, motion, signal: own }, { at: 0 }, ({ at }) => {
    if (goal === undefined) return;
    list.scrollTop = at;
    ours = list.scrollTop;
    if (at === goal) goal = undefined;
  });
  function go(to: number, now = false, spring = springs.follow): void {
    clearTimeout(stopped);
    if (goal === undefined) glide.set({ at: list.scrollTop });
    goal = to;
    if (now) glide.set({ at: to });
    else glide.to({ at: to }, spring, { at: 1 });
  }
  /** The hand has it. */
  function yieldTo(): void {
    if (goal === undefined) return;
    goal = undefined;
    glide.set({ at: list.scrollTop });
  }
  function settle(): void {
    if (own.aborted || isTouched || held !== undefined || !scrolls || !rows) return;
    const at = goal ?? list.scrollTop;
    const to = settleAt(stopsOf(rows(), room?.() ?? list.clientHeight, most()), at, way, came ?? at);
    came = undefined;
    isShowing = false;
    if (Math.abs(to - at) >= 0.5) go(to);
  }
  function stop(): void {
    clearTimeout(stopped);
    if (rows) stopped = setTimeout(settle, STOPPED_MS);
  }

  function show({ top, height }: Pick<ListRow, "top" | "height">, now = false): void {
    const tall = room?.() ?? list.clientHeight;
    const end = most();
    const at = goal ?? list.scrollTop;
    const isClear = (from: number): boolean => top >= from + (from > 0 ? FADE : 0) && top + height <= from + tall - (from < end - 0.5 ? FADE : 0);
    if (isClear(at)) return;
    isShowing = true;
    const to = stopsOf(rows?.() ?? [], tall, end).filter(isClear).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0];
    go(clamp(to ?? (top - FADE < at ? top - FADE : top + height + FADE - tall), 0, end), now);
  }

  function measure(): void {
    if (own.aborted || !isSeen || !(list.clientHeight > 0)) return;
    if (!drawing) host.attachShadow({ mode: "closed" }).append(mark, grip); // closed: no style of the page reaches it
    drawing ??= drawIn(mark);
    if (!host.isConnected) panel.append(host);
    lay();
    follow();
  }

  // ---- taking hold of it
  const wayOf = (event: PointerEvent): number => along(edge, clamp(pointIn(panel, event).y, 0, edge.width)) - track[0];
  function drag(event: PointerEvent): void {
    const free = track[1] - track[0] - here.size;
    if (held === undefined || free <= 0) return;
    const share = clamp((wayOf(event) - held) / free, 0, 1);
    const to = share * most();
    const at = goal ?? list.scrollTop;
    if (Math.abs(to - at) < 0.5) return;
    came ??= list.scrollTop;
    way = to - at;
    isShowing = false;
    go(to, false, springs.track); // also after a press beside it: the list runs there and does not jump
  }
  function letGo(): void {
    held = undefined;
    swell();
    stop();
  }
  grip.addEventListener("mousedown", (event) => event.preventDefault(), { signal: own }); // the focus stays where it is
  grip.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !scrolls) return;
    grip.setPointerCapture(event.pointerId);
    const at = wayOf(event) - here.from;
    held = at >= 0 && at <= here.size ? at : here.size / 2; // beside it: its middle comes to the pointer
    drag(event);
    swell();
  }, { signal: own });
  grip.addEventListener("pointermove", drag, { signal: own });
  grip.addEventListener("lostpointercapture", letGo, { signal: own });
  for (const [type, over] of [["pointerenter", true], ["pointerleave", false]] as const) {
    grip.addEventListener(type, (event) => {
      if (event.pointerType === "touch") return;
      isOver = over;
      if (over) lay();
      swell();
    }, { signal: own });
  }
  // it lies beside the list, so the wheel over it is handed on
  grip.addEventListener("wheel", (event) => {
    if (event.ctrlKey) return;
    event.preventDefault();
    yieldTo();
    list.scrollBy({ top: event.deltaY * [1, 16, list.clientHeight][event.deltaMode]!, behavior: "instant" });
  }, { signal: own, passive: false });

  // ---- while it is there
  list.addEventListener("scroll", () => {
    if (!isSeen) return onScroll?.(true);
    const at = list.scrollTop;
    const isOurs = ours !== undefined && Math.abs(at - ours) < 1;
    if (!isOurs) {
      ours = undefined;
      came ??= last;
      if (at !== last) way = at - last;
      stop();
    }
    last = at;
    if (!isMoving) lay(); // the corner, the edge or the direction may have changed since
    onScroll?.(!isOurs || !isShowing);
    isMoving = true;
    clearTimeout(still);
    still = setTimeout(() => {
      isMoving = false;
      if (!own.aborted) swell();
    }, STILL_MS);
    follow();
  }, { signal: own, passive: true });
  list.addEventListener("wheel", () => {
    yieldTo();
    if (scrolls) stop();
  }, { signal: own, passive: true });
  for (const type of ["touchstart", "touchend", "touchcancel"] as const) {
    list.addEventListener(type, (event) => {
      isTouched = event.touches.length > 0;
      if (isTouched) yieldTo();
      else stop();
    }, { signal: own, passive: true });
  }
  const sizes = new view.ResizeObserver(measure);
  const what = new view.MutationObserver(() => {
    for (const child of list.children) sizes.observe(child);
    measure();
  });

  function away(): void {
    isSeen = scrolls = false;
    sizes.disconnect();
    what.disconnect();
    clearTimeout(still);
    clearTimeout(stopped);
    host.remove();
    for (const words of seen.keys()) words.style.removeProperty("opacity");
    seen.clear();
    list.style.removeProperty("scrollbar-width");
  }
  function come(): void {
    if (forced.matches) return away();
    if (isSeen) return;
    isSeen = true;
    list.style.setProperty("scrollbar-width", "none");
    for (const at of [list, panel, ...list.children]) sizes.observe(at);
    what.observe(list, { childList: true });
    measure();
    moves.set({ up: scrolls ? STANDS : 0 }); // it was there from the start
  }
  forced.addEventListener("change", come, { signal: own });
  own.addEventListener("abort", away);
  come();

  return { show, reset: () => void ((isShowing = true), go(0, true)), fade, measure, detach: () => life.abort() };
}
