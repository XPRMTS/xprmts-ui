import { everyFrame, type PieceContext } from "../../core/runtime/index.ts";
import { times } from "../../tokens/motion.ts";
import { millisecondsOf } from "../../behaviours/springs.ts";
import { outline, pen, point, type Stroke } from "./pen.ts";
import { pathOf } from "./svg.ts";

/** The sheet, in its own units. A stroke keeps the pixels it was written in, and how many units one of them is. */
export const SHEET = { width: 440, height: 220 } as const;

/** A stroke on the sheet: how much of it is there, and since when. */
export interface Mark {
  s: Stroke;
  unit: number;
  /** How many of its places are written, and when each one was. */
  head: number;
  born: number[];
  /** So many of its places are dry already and lie on the lower layer, while the rest is still on its way. */
  set?: number;
  /** It is of the typed name. */
  typed?: boolean;
  /** A long name is written smaller: from one size to another, about the beginning of the line. */
  grows?: undefined | { from: number; to: number; x: number; y: number; since: number };
  /** It goes back to this place, and is gone there. */
  leaves?: undefined | { to: number; from: number; since: number; takes: number };
}

/** A place stays wet this long, and then the ink takes this long to reach its edges. */
const WET = 260, SINKS = 420;
/** The most a hand needs for what it writes by itself, however much it is. */
const WRITES = 1300;
/** Going back, the ink is colour again this far behind the pen. */
const BACK = 34;
/** Ink goes to the lower layer in pieces of so many places, and only where the pen can't change it any more. */
const PIECE = 120, NEAR = 80;
/** A name becomes smaller or larger in this time. */
const GROWS = 200;

/** The sheet with its ink. Dry ink lies on one layer and is never drawn again; what moves is on the other. */
export function ink({ root, motion, signal }: PieceContext<object>, dry: HTMLCanvasElement, wet: HTMLCanvasElement, marks: Mark[], tell: { rest(): void; size(): void; tip(x: number): void }) {
  const page = root.ownerDocument, view = page.defaultView!;
  const under = dry.getContext("2d")!, over = wet.getContext("2d")!;
  const busy = new Set<Mark>();
  let clock = 0, ticking = false, pace = 1, colours = ["", ""], live: { mark: Mark; nib: ReturnType<typeof pen> } | undefined;

  function fill(layer: CanvasRenderingContext2D, mark: Mark, colour: string, from: number, until: number, wide?: (i: number) => number): void {
    const shape = new view.Path2D();
    outline(shape, mark.s, from, until, wide);
    const { grows } = mark, t = !grows || motion.reduced ? 1 : Math.min(1, (clock - grows.since) / GROWS), size = grows ? grows.from + (grows.to - grows.from) * t * t * (3 - 2 * t) : 1;
    layer.save();
    if (grows) { layer.translate(grows.x, grows.y); layer.scale(size, size); layer.translate(-grows.x, -grows.y); }
    layer.scale(mark.unit, mark.unit);
    layer.fillStyle = colour;
    layer.fill(shape);
    layer.restore();
  }
  const wipe = (layer: CanvasRenderingContext2D): void => layer.clearRect(0, 0, SHEET.width, SHEET.height);

  /** The colour runs from the pen, and the ink grows in the middle of it as a point that follows the hand. */
  function draw(mark: Mark): void {
    const { s, born, leaves } = mark, end = mark.head - 1, whole = mark.head >= s.x.length;
    if (end < 0) return;
    const tip = s.l[end]!, dot = leaves && s.l.at(-1)! < 3 ? Math.max(0, 1 - (clock - leaves.since) / leaves.takes) : 1;
    const wide = (i: number): number => s.r[i]! * (whole ? dot : point((tip - s.l[i]!) / 9));
    const sunk = (i: number): number => motion.reduced ? 1 : Math.min(1, Math.max(0, leaves ? (tip - s.l[i]! - 5) / BACK : (clock - born[i]! - WET) / SINKS));
    let first = mark.set ?? 0, last = end;
    while (first <= end && sunk(first) >= 1) first++;
    while (last >= first && sunk(last) <= 0) last--;
    const sure = Math.min(first, s.x.length - NEAR) - 1, had = Math.max(0, (mark.set ?? 0) - 1);
    if (whole && !leaves && !mark.grows && sure - had > PIECE) { fill(under, mark, colours[0]!, had, sure); mark.set = sure + 1; }
    const from = Math.max(0, first - 1), rest = Math.max(0, (mark.set ?? 0) - 1);
    if (first && from > rest) fill(over, mark, colours[0]!, rest, from, wide);
    if (first > end) return;
    fill(over, mark, colours[1]!, from, end, (i) => wide(i) * (1.12 - 0.12 * sunk(i)));
    if (last >= first) fill(over, mark, colours[0]!, from, last, (i) => wide(i) * sunk(i));
  }

  function step(seconds: number): boolean {
    const before = clock;
    clock += seconds * 1000 / pace;
    live?.nib.show();
    let left = motion.reduced ? Infinity : clock - before;
    // what it writes by itself comes one after the other, and the faster the more there is
    const waits = marks.filter((mark) => mark !== live?.mark && !mark.leaves && mark.head < mark.s.x.length);
    const all = waits.reduce((sum, { s, head }) => sum + s.t.at(-1)! - (s.t[head] ?? 0) + 40, 0);
    if (all) writing = Math.max(writing, all / WRITES, 1); else writing = 0;
    left *= writing;
    for (const mark of waits) {
      const { s } = mark, had = mark.head, start = s.t[Math.max(0, had - 1)]!;
      while (mark.head < s.x.length && s.t[mark.head]! - start <= left) mark.head++;
      left -= s.t[Math.max(0, mark.head - 1)]! - start;
      if (mark.head < s.x.length) { if (mark.head === had) mark.head++; left = 0; }
      if (left <= 0) break;
    }
    const at = waits.find(({ head, s }) => head < s.x.length);
    tell.tip(at ? at.s.x[Math.max(0, at.head - 1)]! * at.unit : Infinity);
    wipe(over);
    for (const mark of busy) {
      if (mark === live?.mark) mark.head = mark.s.x.length;
      const had = mark.born.length;
      mark.born.length = Math.min(had, mark.head);
      for (let i = had; i < mark.head; i++) mark.born.push(before + (clock - before) * (i - had + 1) / (mark.head - had));
      if (mark.leaves) {
        const { to, from, since, takes } = mark.leaves, t = motion.reduced ? 1 : Math.min(1, (clock - since) / takes);
        const l = mark.s.l[from]! + (mark.s.l[to]! - mark.s.l[from]!) * t * t * (3 - 2 * t);
        mark.head = from + 1;
        while (mark.head > to && mark.s.l[mark.head - 1]! > l) mark.head--;
        if (t === 1) { busy.delete(mark); continue; }
      } else if (mark.grows && (motion.reduced || clock - mark.grows.since >= GROWS) && mark.grows.to === 1) {
        mark.grows = undefined;
      }
      if (!mark.leaves && !mark.grows && mark !== live?.mark && mark.head >= mark.s.x.length && (motion.reduced || clock - mark.born.at(-1)! >= WET + SINKS)) {
        fill(under, mark, colours[0]!, Math.max(0, (mark.set ?? 0) - 1), mark.s.x.length - 1);
        mark.set = 0;
        busy.delete(mark);
        continue;
      }
      draw(mark);
    }
    if (!busy.size) tell.rest();
    return (ticking = busy.size > 0);
  }
  let writing = 0;
  function start(): void {
    if (ticking || !busy.size) return;
    ticking = true;
    resize();
    pace = Math.max(0.005, Math.min(1.5, (millisecondsOf(view.getComputedStyle(root).getPropertyValue("--xpui-time-micro")) ?? times.micro) / times.micro));
    everyFrame(step, signal);
  }
  /** Everything that is dry, again. */
  function redraw(): void {
    wipe(under);
    for (const mark of marks) if (!busy.has(mark) || mark.set) fill(under, mark, colours[0]!, 0, busy.has(mark) ? mark.set! - 1 : mark.s.x.length - 1);
  }

  /** The browser's own count of the screen's pixels, so that every pixel of the sheet is one of the screen's. */
  let width = 0, height = 0;
  function resize(sizes?: ResizeObserverEntry[]): void {
    const exact = sizes?.at(-1)?.devicePixelContentBoxSize?.[0], box = dry.getBoundingClientRect(), scale = view.devicePixelRatio || 1;
    // without the exact count what was counted before holds: it is asked for the colours too
    const w = exact?.inlineSize ?? (sizes || !width ? Math.round(box.width * scale) : width), h = exact?.blockSize ?? (sizes || !height ? Math.round(box.height * scale) : height);
    const now = [view.getComputedStyle(dry).color, view.getComputedStyle(wet).color];
    if (!w || !h || (w === width && h === height && now.join() === colours.join())) return;
    width = w; height = h; colours = now;
    for (const layer of [under, over]) {
      layer.canvas.width = w; layer.canvas.height = h;
      layer.setTransform(w / SHEET.width, 0, 0, h / SHEET.height, 0, 0);
    }
    redraw();
    for (const mark of busy) draw(mark);
    tell.size();
  }
  const sizes = new view.ResizeObserver(resize), looks = new MutationObserver(() => resize());
  try { sizes.observe(dry, { box: "device-pixel-content-box" }); } catch { sizes.observe(dry); }
  // A page may mount it before it is put in its place: then only the page itself is known, and the rest is read as a movement starts
  const around = new Set<HTMLElement>([page.documentElement]);
  for (let node: HTMLElement | null = root; node; node = node.parentElement) around.add(node);
  for (const node of around) looks.observe(node, { attributeFilter: ["data-xpui-ground", "data-xpui-look", "data-xpui-accent", "class"] });
  for (const media of ["(forced-colors: active)", "(prefers-color-scheme: dark)"]) view.matchMedia(media).addEventListener("change", () => resize(), { signal });
  signal.addEventListener("abort", () => { sizes.disconnect(); looks.disconnect(); wipe(under); wipe(over); });
  motion.onChange((reduced) => { if (reduced) start(); });

  return {
    resize,
    get isMoving() { return busy.size > 0; }, get clock() { return clock; },
    /** A stroke by hand. What `move` is told is on the sheet with the next picture. */
    begin(mark: Mark) {
      const nib = pen(mark.s);
      live = { mark, nib };
      marks.push(mark);
      busy.add(mark);
      return { move: nib.move, start, end() { nib.show(); live = undefined; start(); } };
    },
    /** Strokes that the pad writes by itself, from where each one is. */
    write(...more: Mark[]): void {
      for (const mark of more) { if (!marks.includes(mark)) marks.push(mark); mark.leaves = undefined; mark.set = 0; busy.add(mark); }
      redraw();
      start();
    },
    /** Takes strokes back along their own way, to a place of theirs or altogether. */
    unwrite(gone: Mark[], to = 0): void {
      for (const mark of gone) {
        const at = marks.indexOf(mark), from = Math.max(0, mark.head - 1);
        if (at >= 0) marks.splice(at, 1);
        mark.set = 0;
        mark.leaves = { to, from, since: clock, takes: Math.min(460, 160 + (mark.s.l[from]! - mark.s.l[to]!) * 0.7) };
        busy.add(mark);
      }
      redraw();
      start();
    },
    /** Takes a stroke off at once. */
    drop(mark: Mark): void { const at = marks.indexOf(mark); if (at >= 0) marks.splice(at, 1); busy.delete(mark); redraw(); start(); if (!busy.size) wipe(over); },
    /** Another sheet, at once. */
    clean(): void { marks.length = 0; busy.clear(); live = undefined; redraw(); wipe(over); },
    svg(colour: string, words = ""): string {
      const paths = marks.filter(({ s }) => s.x.length).map(({ s, unit }) => `<path d="${pathOf(s, unit)}"/>`);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SHEET.width} ${SHEET.height}" width="${SHEET.width}" height="${SHEET.height}" fill="${colour}">${paths.join("")}${words}</svg>`;
    },
    picture(colour: string, more?: (layer: CanvasRenderingContext2D) => void): string {
      const out = Object.assign(page.createElement("canvas"), { width: SHEET.width * 3, height: SHEET.height * 3 }), layer = out.getContext("2d")!;
      layer.scale(3, 3);
      for (const mark of marks) fill(layer, mark, colour, 0, mark.s.x.length - 1);
      layer.fillStyle = colour;
      more?.(layer);
      return out.toDataURL("image/png");
    },
  };
}
