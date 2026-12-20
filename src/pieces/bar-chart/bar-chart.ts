import { createSprings } from "../../behaviours/springs.ts";
import type { Spot } from "../../behaviours/point.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { cleaned, decimalsOf, readTable, wordsIn, writeTable, type ChartData } from "../../behaviours/chart-base/data.ts";
import { readByHand, type At } from "../../behaviours/chart-base/hands.ts";
import { scaleFor } from "../../behaviours/chart-base/scale.ts";
import { accentFor, accentOf, ambientOf, watchAccent } from "../../behaviours/chart-base/tones.ts";
import { buildStage, FOOT, HEAD, put } from "../../behaviours/chart-base/stage.ts";
import { createLevel, type Mark, type Parts } from "./level.ts";
import { createNumber, INSIDE, LINE, roomFor, type Place } from "./number.ts";

export type { ChartData } from "../../behaviours/chart-base/data.ts";

/** Comes from the root each time another value is read. Its `detail` says which. Without a value none is read any more. */
export const READ = "xpui-bar-chart-read";

export interface Read {
  readonly name: string;
  readonly series: string;
  readonly value: number | null;
}

export const defaults = {
  /** The series on top of each other, with the whole above them. */
  stacked: false,
  signed: false,
  unit: "",
  before: "",
  empty: "No data yet",
  loading: "Loading",
  missing: "No data",
  together: "Together",
};

const NAME = "xpui-bar-chart";
/** One step of the scale for about so many px. */
const STEP_PX = 46;
/** Figures over a bar, the largest inside one, the smallest that may stand there, and the room beside it. */
const OVER = { narrow: 17, wide: 20 };
const SMALLEST = 13;
const BESIDE = 3.5;
const ROOMY = 520;
const SEAM = 2;

interface Bar extends At {
  readonly element: HTMLElement;
  bottom: number;
  height: number;
}

export const mount = createMount(defaults, (context) => {
  const { root, options, signal } = context;
  const own = root.ownerDocument;
  const view = own.defaultView!;
  const table = root.querySelector<HTMLTableElement>("table")!;
  const title = (table.caption?.textContent ?? "").trim();
  const words = wordsIn(root.closest<HTMLElement>("[lang]")?.lang || undefined, options);

  const base = buildStage(root, NAME, title);
  const { stage, range } = base;
  const bars = base.make("bars", stage);
  const makeLine = (): Parts => ({ line: base.make("level", stage), ink: base.make("ink", stage) });
  const [oneLine, otherLine, number] = [makeLine(), makeLine(), base.make("number", stage)];
  for (const part of [oneLine.ink, otherLine.ink, number]) part.setAttribute("data-xpui-pair", "");
  const ruler = base.make("ruler", stage);
  const rulerMissing = base.make("ruler", stage);
  const probe = base.make("probe", stage);
  root.setAttribute("data-xpui-drawn", "");

  let data = readTable(table);
  let waits = root.getAttribute("data-xpui-state") === "loading";
  let at: At | null = null;
  let decimals = 0;
  const drawn = new Map<string, Bar>();
  /** Where everything ends up once it is at rest, in px. */
  const rest = { width: 0, height: 0, start: 0, cell: 0, wide: 0, size: OVER.narrow, longest: 0, missing: 0, beyond: 0, isInside: false, lo: 0, hi: 1 };
  let wasMoving = true;

  const groups = (): number => data.names.length;
  const series = (): number => data.series.length;
  const isStacked = (): boolean => options.stacked && series() > 1;
  /** The whole of a stack is read too, behind its last part. */
  const readings = (): number => series() + (isStacked() ? 1 : 0);
  const valueAt = ({ i, k }: At): number | null => {
    if (k < series()) return data.series[k]?.values[i] ?? null;
    const parts = data.series.map(({ values }) => values[i] ?? null);
    return parts.every((part) => part === null) ? null : Number(parts.reduce<number>((sum, part) => sum + (part ?? 0), 0).toFixed(6));
  };
  const keyOf = ({ i, k }: At): string => `bar ${i} ${k}`;

  const moving = createSprings<string>(context, { lo: 0, hi: 1, start: 0, cell: 0 }, draw);

  /** From the zero of a bar to its end, in px from the foot of the drawing. `up` is what it stands on. */
  function ends(i: number, value: (bar: At) => number, y: (value: number) => number): { readonly from: number; readonly to: number }[] {
    let [up, down] = [0, 0];
    const last = (isBelow: boolean): number => data.series.findLastIndex(({ values }) => (isBelow ? (values[i] ?? 0) < 0 : (values[i] ?? 0) > 0));
    return Array.from({ length: Math.max(series(), 1) }, (_, k) => {
      const its = value({ i, k });
      if (!isStacked()) return { from: Math.round(y(0)), to: y(its) }; // on the very line
      const on = its < 0 ? down : up;
      if (its < 0) down += its;
      else up += its;
      const [from, to] = [y(on), y(on + its)];
      const seam = k === last(its < 0) ? 0 : Math.min(SEAM, Math.abs(to - from));
      return { from, to: to - Math.sign(to - from) * seam };
    });
  }
  const atRest = (value: number): number => ((value - rest.lo) / (rest.hi - rest.lo)) * rest.height;
  const restOf = (i: number): { readonly from: number; readonly to: number }[] => ends(i, (bar) => valueAt(bar) ?? 0, atRest);

  function draw(now: Readonly<Record<string, number>>): void {
    const { lo = 0, hi = 1 } = now;
    const y = (value: number): number => ((value - lo) / (hi - lo)) * rest.height;
    put(stage, "--xpui-bar-chart-start", now.start!);
    put(stage, "--xpui-bar-chart-cell", now.cell!);
    base.drawSteps(y);
    if (now.cell !== rest.cell || now.start !== rest.start || wasMoving) base.drawNames(now.start!, now.cell!);
    wasMoving = now.cell !== rest.cell;
    const groupsDrawn = new Map<number, { readonly from: number; readonly to: number }[]>();
    for (const [key, bar] of drawn) {
      if (!groupsDrawn.has(bar.i)) groupsDrawn.set(bar.i, ends(bar.i, (its) => now[keyOf(its)] ?? 0, y));
      const value = now[key]!;
      if (value === 0 && (bar.i >= groups() || bar.k >= series())) {
        bar.element.remove();
        drawn.delete(key);
        continue;
      }
      const { from, to } = groupsDrawn.get(bar.i)![bar.k] ?? { from: y(0), to: y(value) };
      bar.bottom = FOOT + Math.min(from, to);
      bar.height = Math.abs(to - from);
      put(bar.element, "bottom", bar.bottom);
      put(bar.element, "height", bar.height);
      bar.element.classList.toggle("xpui-is-below", value < 0);
    }
    figure.draw();
  }

  /** The middle of a bar at rest. */
  function middleOf({ i, k }: At, { start, cell }: { readonly start?: number; readonly cell?: number } = rest): number {
    const across = isStacked() || k >= series() ? 0 : k - (series() - 1) / 2;
    return (start ?? 0) + (cell ?? 0) * (i + 0.5) + across * (rest.wide + SEAM);
  }

  /** What is read as it stands at this moment. While new data comes the number says how long its bar is by now. */
  function placeNow(): Place | null {
    if (!at) return null;
    const { i, k } = at;
    const middle = middleOf(at, moving.now);
    if (valueAt(at) === null) return { text: options.missing, middle, long: 0 };
    const parts = data.series.map((_, part) => moving.now[keyOf({ i, k: part })] ?? 0);
    const value = k < series() ? parts[k]! : Number(parts.reduce((sum, part) => sum + part, 0).toFixed(6));
    return { text: words.full(value, decimals), middle, long: drawn.get(keyOf(at))?.height ?? 0 };
  }

  const figure = createNumber(number, {
    get width() { return rest.width; },
    get height() { return rest.height; },
    get longest() { return at && valueAt(at) === null ? rest.missing : rest.longest; },
    get size() { return rest.size; },
    get isInside() { return rest.isInside; },
    place: placeNow,
  });

  /** The bar that is read, for the line to the next one. Only what stands on zero can be compared: no part of a stack, but the whole. */
  function markOf(bar: At | null): Mark | null {
    const value = bar && valueAt(bar);
    if (!bar || value === null || (isStacked() && (bar.k < series() || data.series.some(({ values }) => (values[bar.i] ?? 0) < 0)))) return null;
    const [middle, zero, end] = [middleOf(bar), Math.round(atRest(0)), atRest(value)];
    return { id: keyOf(bar), start: middle - rest.wide / 2, end: middle + rest.wide / 2, low: Math.min(zero, end), high: Math.max(zero, end), value: end };
  }
  const level = createLevel(context, [oneLine, otherLine], {
    figures: () => (number.classList.contains("xpui-is-in") ? { low: INSIDE, high: INSIDE + rest.size * LINE } : null),
    /** On the whole of a stack the line lies on one of its parts. */
    tint: (ink, height) => at && inkOn(ink, at.k < series() ? at.k : Math.max(0, restOf(at.i).findIndex(({ from, to }) => from !== to && height <= to + SEAM))),
  });

  /** What `rest.beyond` was worked out for. */
  let known = "";
  /** Reads everything first and writes after, so that the page is laid out twice and not once for each word. */
  function measure(): void {
    // reads, with nothing written yet
    const [width, height] = [stage.clientWidth, stage.clientHeight - FOOT - HEAD];
    if (width <= 0 || height <= 0) return;
    rest.width = width;
    rest.height = height;
    isRtl = view.getComputedStyle(stage).direction === "rtl";
    const gutter = base.gutter();
    const widths = base.nameWidths();
    const pixel = 1 / (view.devicePixelRatio || 1);
    // the longest number there is decides for all of them, so that its size never changes on the way
    const all = data.names.flatMap((_, i) => Array.from({ length: readings() }, (_, k) => valueAt({ i, k })));
    const longest = all.map((value) => (value === null ? "" : words.full(value, decimals))).reduce((most, text) => (text.length > most.length ? text : most), "0");
    const of = `${width} ${gutter} ${groups()} ${series()} ${longest} ${isStacked()}`;
    if (of !== known) rest.beyond = 0;
    const room = (width - gutter - rest.beyond) / Math.max(1, groups());
    // whole pixels, or one bar is wider than the next. What is left over stands at both ends
    rest.cell = room < 4 ? room : Math.floor(room / pixel) * pixel;
    rest.start = gutter + Math.floor((width - gutter - rest.beyond - rest.cell * groups()) / 2);
    const largest = width >= ROOMY ? OVER.wide : OVER.narrow;

    // writes, then one read of all the widths that these decide
    put(stage, "--xpui-bar-chart-count", isStacked() ? 1 : Math.max(1, series()), "");
    put(probe, "--xpui-bar-chart-cell", rest.cell);
    // Only the two rulers need the trial size. Changing it on the stage
    // would restyle every bar and axis label at each measurement.
    put(ruler, "--xpui-bar-chart-size", largest);
    put(rulerMissing, "--xpui-bar-chart-size", largest);
    if (ruler.textContent !== longest) ruler.textContent = longest;
    if (rulerMissing.textContent !== options.missing) rulerMissing.textContent = options.missing;
    base.place(data.names.map((_, i) => rest.start + rest.cell * (i + 0.5)), width, widths);
    rest.wide = Number.parseFloat(view.getComputedStyle(probe).width) || rest.cell;
    const [atLargest, missingAtLargest] = [ruler.offsetWidth, rulerMissing.offsetWidth];
    const fits = Math.min(largest, (largest * (rest.wide - 2 * BESIDE)) / Math.max(1, atLargest));
    // all or none, so that it stands at one height for the whole chart
    const size = Math.floor(fits * 2) / 2;
    rest.isInside = fits >= SMALLEST && !isStacked() && all.every((value) => value !== null && value > 0 && atRest(value) >= roomFor(size));
    rest.size = rest.isInside ? size : largest;
    if (of !== known) {
      known = of;
      // above the drawing a number is wider than its bar: the last one needs room for it, to stand in the middle there too
      const last = { i: groups() - 1, k: series() - 1 };
      rest.beyond = rest.isInside ? 0 : Math.max(0, Math.ceil((middleOf(last) + atLargest / 2 - width) * (1 + 1 / groups())));
      if (rest.beyond > 0) return measure();
    }
    put(number, "--xpui-bar-chart-size", rest.size);
    if (rest.size === largest) {
      // the size did not change: what was read stands
      [rest.longest, rest.missing] = [atLargest, missingAtLargest];
      return;
    }
    put(ruler, "--xpui-bar-chart-size", rest.size);
    put(rulerMissing, "--xpui-bar-chart-size", rest.size);
    [rest.missing, rest.longest] = [rulerMissing.offsetWidth, ruler.offsetWidth];
  }

  function aim(how: "now" | "data"): void {
    const drawing = { lo: rest.lo, hi: rest.hi, start: rest.start, cell: rest.cell };
    if (how === "now") return moving.set(drawing);
    const values = Object.fromEntries([...drawn].map(([key, bar]) => [key, (waits ? null : data.series[bar.k]?.values[bar.i]) ?? 0]));
    moving.to({ ...drawing, ...values }, springs.glide);
  }

  /** Takes the data as it is now, and moves there from what is drawn. */
  function update(initial = false): void {
    const isFirst = rest.height === 0;
    const nothing = waits || data.series.every(({ values }) => values.every((value) => value === null));
    root.classList.toggle("xpui-is-loading", waits);
    root.setAttribute("aria-busy", String(waits));
    base.say(waits ? options.loading : nothing ? options.empty : "");
    decimals = decimalsOf(data);
    if (!waits || isFirst) {
      const totals = data.names.flatMap((_, i) => {
        const parts = data.series.map(({ values }) => values[i] ?? 0);
        return isStacked() ? [parts.reduce((sum, part) => sum + Math.max(0, part), 0), parts.reduce((sum, part) => sum + Math.min(0, part), 0)] : [];
      });
      const tall = stage.clientHeight - FOOT - HEAD;
      const scale = scaleFor(nothing ? [] : [...data.series.flatMap(({ values }) => values), ...totals], Math.round(tall / STEP_PX));
      [rest.lo, rest.hi] = [scale.lo, scale.hi];
      base.scale(scale, words);
    }
    base.name(data);
    base.items().forEach((item, k) => tone(item, k));
    const fresh: Record<string, number> = {};
    data.names.forEach((_, i) =>
      data.series.forEach((_, k) => {
        const key = keyOf({ i, k });
        if (drawn.has(key)) return;
        const element = base.make("bar", bars);
        element.style.setProperty("--xpui-bar-chart-i", String(i));
        element.style.setProperty("--xpui-bar-chart-k", String(isStacked() ? 0 : k));
        tone(element, k);
        drawn.set(key, { i, k, element, bottom: 0, height: 0 });
        fresh[key] = 0;
      }),
    );
    const direct = initial && context.motion.reduced;
    if (!direct) moving.set(fresh);
    range.max = String(Math.max(0, groups() - 1));
    range.disabled = nothing;
    if (nothing || (at && (at.i >= groups() || at.k >= readings()))) read(null);
    measure();
    if (direct) {
      // The initial still frame needs just the final scale and values.
      for (const [key, bar] of drawn) fresh[key] = waits ? 0 : data.series[bar.k]?.values[bar.i] ?? 0;
      moving.set({ ...fresh, lo: rest.lo, hi: rest.hi, start: rest.start, cell: rest.cell });
    } else {
      if (isFirst) aim("now");
      aim("data");
    }
    level.begin(markOf(at));
    tell();
  }

  /** What a screen reader says for the slider: also while nothing is read, so that it is true right after new data. */
  function tell(): void {
    if (groups() === 0) return;
    const here = at ?? { i: within(Number(range.value) || 0, groups() - 1), k: 0 };
    const value = valueAt(here);
    const name = here.k < series() ? data.series[here.k]!.name : options.together;
    range.value = String(here.i);
    range.setAttribute("aria-valuetext", `${data.names[here.i]}${series() > 1 ? `, ${name}` : ""}: ${value === null ? options.missing : words.full(value)}`);
  }

  /** The colour of series `k`: see chart-base/tones.ts. */
  const tone = (part: HTMLElement, k: number): void => part.style.setProperty("--xpui-bar-chart-tone", accentFor(part, k, ambientOf(root)) ?? `var(--xpui-bar-chart-${k + 1})`);

  /** The ink of what lies on the bar that is read: its number, and the line. A bar that has an accent of its own has that accent's ink. */
  function inkOn(part: HTMLElement, k: number): void {
    const accent = k < series() ? accentOf(ambientOf(root), k) : null;
    if (accent) part.setAttribute("data-xpui-accent", accent);
    else part.removeAttribute("data-xpui-accent");
    part.style.setProperty("--xpui-bar-chart-ink", k >= series() ? "currentColor" : accent ? "var(--xpui-on-accent)" : `var(--xpui-bar-chart-on-${k + 1})`);
  }
  function read(next: At | null, _spot?: Spot, isFinger = false): void {
    if (next && (waits || range.disabled)) next = null;
    if (at?.i === next?.i && at?.k === next?.k) return; // on one bar the hand moves nothing
    const was = at;
    at = next;
    stage.classList.toggle("xpui-is-reading", at !== null);
    for (const { i, k, element } of drawn.values()) {
      element.classList.toggle("xpui-is-read", at !== null && i === at.i && (k === at.k || at.k === series()));
    }
    base.read(at?.i ?? null, at?.k ?? null);
    if (at) {
      if (!was) measure(); // corners and spacing may have changed since
      inkOn(number, at.k);
      put(stage, "--xpui-bar-chart-longest", valueAt(at) === null ? rest.missing : rest.longest);
      figure.draw(isFinger);
      tell();
    }
    level.go(markOf(at));
    const detail: Read = at ? { name: data.names[at.i]!, series: at.k < series() ? data.series[at.k]!.name : options.together, value: valueAt(at) } : { name: "", series: "", value: null };
    root.dispatchEvent(new CustomEvent<Read>(READ, { detail, bubbles: true }));
  }

  const within = (value: number, most: number): number => Math.max(0, Math.min(most, value));

  /** Which way the page reads is asked when the chart is measured, not on every move of the hand. */
  let isRtl = false;
  const startOf = ({ x, width }: Spot): number => (isRtl ? width - x : x);

  /** Judged by where the bars are at rest, so nothing that moves can run away from the hand. */
  function find(spot: Spot): At {
    const across = startOf(spot);
    const i = within(Math.floor((across - rest.start) / rest.cell), groups() - 1);
    if (!isStacked()) {
      const inside = (across - middleOf({ i, k: 0 })) / (rest.wide + SEAM);
      return { i, k: within(Math.round(inside), series() - 1) };
    }
    const up = HEAD + rest.height - spot.y;
    const k = restOf(i).findIndex(({ from, to }) => from !== to && up >= Math.min(from, to) && up <= Math.max(from, to) + SEAM);
    return { i, k: k < 0 ? series() : k };
  }

  let last: At = { i: 0, k: 0 };
  root.addEventListener(READ, () => void (last = at ?? last), { signal });
  readByHand({
    root,
    stage,
    range,
    signal,
    now: () => at,
    find,
    read,
    lift: () => {}, // what was read last stays, and where it is
    step: (across, up) => {
      const from = at ?? last;
      // with one series up and down go on to the next bar, as on any slider
      return readings() === 1 ? { i: within(from.i + across + up, groups() - 1), k: 0 } : { i: within(from.i + across, groups() - 1), k: within(from.k + up, readings() - 1) };
    },
  });

  update(true);
  const fit = (): void => {
    const was = `${rest.width} ${rest.height} ${rest.start} ${rest.size} ${rest.wide}`;
    measure();
    if (was !== `${rest.width} ${rest.height} ${rest.start} ${rest.size} ${rest.wide}`) {
      aim("now");
      level.begin(markOf(at));
    }
  };
  const watch = new view.ResizeObserver(() => {
    if (stage.clientWidth !== rest.width || stage.clientHeight !== rest.height + HEAD + FOOT) fit();
  });
  watch.observe(stage);
  // the page may change its accent: the third and fourth series are chosen against it
  watchAccent(root, signal, () => {
    base.items().forEach((item, k) => tone(item, k));
    for (const { k, element } of drawn.values()) tone(element, k);
    if (at) inkOn(number, at.k);
  });
  const faces = own.fonts as FontFaceSet | undefined;
  if (faces?.status === "loading") void faces.ready.then(() => signal.aborted || fit());
  signal.addEventListener("abort", () => {
    watch.disconnect();
    base.release();
    root.removeAttribute("data-xpui-drawn");
    root.removeAttribute("aria-busy");
    root.classList.toggle("xpui-is-loading", false);
  });

  return {
    /** Moves to new data. Without any, or while it is on its way, the scale and the names stay. */
    set(next: ChartData): void {
      waits = false;
      root.removeAttribute("data-xpui-state"); // or a mount after `destroy` would wait for good
      data = cleaned(next);
      writeTable(table, data, words);
      update();
    },
    /** New data is on its way: the bars sink, and the scale and the names stay. */
    wait(): void {
      waits = true;
      update();
    },
    /** Reads one value, as a hand would. `null` reads none. With stacked series, the one behind the last is the whole. */
    read(i: number | null, k = 0): void {
      read(i === null || groups() === 0 ? null : { i: within(i, groups() - 1), k: within(k, readings() - 1) });
    },
  };
});
