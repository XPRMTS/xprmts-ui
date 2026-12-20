import { createSprings } from "../../behaviours/springs.ts";
import { pointIn, type Spot } from "../../behaviours/point.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { cleaned, decimalsOf, readTable, wordsIn, writeTable, type ChartData } from "../../behaviours/chart-base/data.ts";
import { readByHand, type At } from "../../behaviours/chart-base/hands.ts";
import { scaleAround } from "../../behaviours/chart-base/scale.ts";
import { accentFor, ambientOf, watchAccent } from "../../behaviours/chart-base/tones.ts";
import { buildStage, FOOT, HEAD, put } from "../../behaviours/chart-base/stage.ts";
import { apart, pathOf, runOf, yAt, type Run } from "../../behaviours/chart-base/curve.ts";

export type { ChartData } from "../../behaviours/chart-base/data.ts";

/** Comes from the root each time another value is read. Without a value none is read any more. */
export const READ = "xpui-line-chart-read";
/** Comes when a line is hidden or shown. */
export const SERIES = "xpui-line-chart-series";

export interface Read {
  readonly name: string;
  readonly values: readonly { readonly series: string; readonly value: number | null }[];
}

export const defaults = {
  /** The area under the line, in one piece. */
  filled: false,
  signed: false,
  unit: "",
  before: "",
  empty: "No data yet",
  loading: "Loading",
  missing: "No data",
};

const NAME = "xpui-line-chart";
const SVG = "http://www.w3.org/2000/svg";
/** One step of the scale for about so many px. */
const STEP_PX = 46;
/** Beside the plot, so that a point on its edge isn't cut. */
const PAD = 8;
/** The names at the ends of the lines: from this width on, and the room between them and the line. */
const ROOMY = 560;
const END_GAP = 12;
const END_HIGH = 18;
const END_APART = 20;
/** The numbers at the ends of the lines: of a single one, and of several, with the sign of the line in front and the room around it. */
const ALONE = { narrow: 17, wide: 20 };
const BESIDE = 14;
const SIGN = 14;
/** In the place of a number that isn't there. */
const NONE = "\u2013";


/** The paths of one line. There are two copies of them: the second is drawn over the first and shows only the stretch that was pulled. */
interface Paths {
  readonly group: SVGElement;
  readonly fill: SVGElement;
  readonly curve: SVGElement;
  readonly lone: SVGElement;
}

interface Drawn {
  readonly paths: readonly [Paths, Paths];
  readonly dot: HTMLElement;
  /** The number at the end of the line. */
  readonly label: HTMLElement;
  runs: Run[];
}

export const mount = createMount(defaults, (context) => {
  const { root, options, signal } = context;
  const own = root.ownerDocument;
  const view = own.defaultView!;
  const table = root.querySelector<HTMLTableElement>("table")!;
  const title = (table.caption?.textContent ?? "").trim();
  const language = root.closest<HTMLElement>("[lang]")?.lang || undefined;
  const words = wordsIn(language, options);
  const changes = wordsIn(language, { ...options, signed: true });

  let pointed: number | null = null;
  let visible: boolean[] = [];
  const base = buildStage(root, NAME, title, {
    press: (k) => show(k, !visible[k]),
    point(k) {
      pointed = k;
      paint();
    },
  });
  const { stage, range } = base;
  const svg = own.createElementNS(SVG, "svg") as SVGSVGElement;
  svg.setAttribute("class", `${NAME}__svg`);
  stage.insertBefore(svg, base.lines.nextSibling);
  const lit = own.createElementNS(SVG, "svg") as SVGSVGElement;
  lit.setAttribute("class", `${NAME}__svg ${NAME}__svg-lit`);
  stage.insertBefore(lit, svg.nextSibling);
  const stretch = base.make("stretch", stage);
  stage.insertBefore(stretch, svg);
  const reading = base.make("reading", stage);
  const ruler = base.make("ruler", stage);
  const said = base.make("compare", base.key.parentNode as HTMLElement);
  said.setAttribute("aria-live", "polite");
  root.setAttribute("data-xpui-drawn", "");

  let data = readTable(table);
  let waits = root.getAttribute("data-xpui-state") === "loading";
  let at: At | null = null;
  let decimals = 0;
  /** Nothing to read: the slider stays where it is, so that a key never loses it. */
  let isEmpty = false;
  const drawn: Drawn[] = [];
  /** Which values are there, for each series. Longer than the data while the row is getting shorter. */
  let there: boolean[][] = [];
  let drawnM = 0;
  const known = new Set<string>();
  /** Where everything ends up once it is at rest, in px. */
  const rest = { width: 0, height: 0, start: 0, right: 0, m: 0, span: 1, lo: 0, hi: 1, isEnd: false, number: 0 };
  /** The row as it is drawn at this moment. */
  const now = { start: 0, cell: 1 };

  const groups = (): number => data.names.length;
  const series = (): number => data.series.length;
  const shownCount = (): number => visible.filter(Boolean).length;
  const keyOf = (i: number, k: number): string => `v ${i} ${k}`;
  const valueAt = (i: number, k: number): number | null => data.series[k]?.values[i] ?? null;
  const within = (value: number, most: number): number => Math.max(0, Math.min(most, value));
  /** Which way the page reads is asked when the chart is measured, not on every move of the hand. */
  let isRtl = false;
  const startOf = ({ x, width }: Spot): number => (isRtl ? width - x : x);
  /** From the first value to the last, at rest. */
  const across = (): number => Math.max(1, rest.right - rest.start);
  const xAt = (i: number, span: number): number => (rest.m === 1 ? rest.start + across() / 2 : rest.start + (across() * i) / Math.max(span, 1e-3));
  const xRest = (i: number): number => xAt(i, rest.span);
  const sinkOf = (nowAt: Readonly<Record<string, number>>, k: number): number => 1 - (1 - (nowAt[`h ${k}`] ?? 0)) * (1 - (nowAt.w ?? 0));

  const moving = createSprings<string>(context, { lo: 0, hi: 1, span: 1, w: waits ? 1 : 0 }, draw);
  const reader = createSprings<string>(context, { points: 0, cut: 0 }, () => drawReading());

  /** The colour of line `k`: see chart-base/tones.ts. */
  const tone = (part: HTMLElement | SVGElement, k: number): void => part.style.setProperty("--xpui-line-chart-tone", accentFor(part, k, ambientOf(root)) ?? `var(--xpui-line-chart-${k + 1})`);
  /** Gives every part its colour again, for names that are new and for a page that has changed its accent. */
  function retone(): void {
    drawn.forEach((one, k) => [one.paths[0].group, one.paths[1].group, one.dot, one.label].forEach((part) => tone(part, k)));
    base.items().forEach((item, k) => tone(item, k));
  }

  function ensureSeries(): void {
    while (drawn.length > series()) {
      const gone = drawn.pop()!;
      for (const part of [gone.paths[0].group, gone.paths[1].group, gone.dot, gone.label]) part.remove();
    }
    while (drawn.length < series()) {
      const k = drawn.length;
      const made = [svg, lit].map((on): Paths => {
        const [group, fill, curve, lone] = ["g", "path", "path", "path"].map((tag) => own.createElementNS(SVG, tag) as SVGElement);
        group!.setAttribute("class", `${NAME}__series-group`);
        fill!.setAttribute("class", `${NAME}__fill`);
        curve!.setAttribute("class", `${NAME}__curve`);
        lone!.setAttribute("class", `${NAME}__lone`);
        group!.append(fill!, curve!, lone!);
        on.append(group!);
        tone(group!, k);
        return { group: group!, fill: fill!, curve: curve!, lone: lone! };
      }) as [Paths, Paths];
      const dot = base.make("dot", reading);
      const label = base.make("value", stage);
      for (const part of [dot, label]) tone(part, k);
      drawn.push({ paths: made, dot, label, runs: [] });
    }
  }

  /** Writes an attribute of the drawing, if it has changed. */
  function write(on: Element & { wrote?: Record<string, string> }, name: string, text: string): void {
    const wrote = (on.wrote ??= {});
    if (wrote[name] === text) return;
    wrote[name] = text;
    on.setAttribute(name, text);
  }

  function draw(at_: Readonly<Record<string, number>>): void {
    const { lo = 0, hi = 1, span = 1 } = at_;
    const [total, height] = [HEAD + rest.height + FOOT, rest.height];
    if (drawnM > rest.m && Math.abs(span - rest.span) < 0.005) {
      drawnM = rest.m;
      there = there.map((row) => row.slice(0, drawnM));
    }
    const y = (value: number): number => ((value - lo) / (hi - lo)) * height;
    base.drawSteps(y);
    now.cell = rest.m === 1 ? across() : across() / Math.max(span, 1e-3);
    now.start = rest.m === 1 ? rest.start : rest.start - now.cell / 2;
    put(stage, "--xpui-line-chart-start", now.start);
    put(stage, "--xpui-line-chart-cell", now.cell);
    base.drawNames(now.start, now.cell);
    drawStretch(span);
    const ends: number[] = [];
    drawn.forEach((one, k) => {
      const sink = sinkOf(at_, k);
      const [runs, lones] = [[] as Run[], [] as [number, number][]];
      let [xs, ys]: [number[], number[]] = [[], []];
      const flush = (): void => {
        if (xs.length > 1) runs.push(runOf(xs, ys));
        else if (xs.length === 1) lones.push([xs[0]!, ys[0]!]);
        [xs, ys] = [[], []];
      };
      let lastY = 0;
      for (let i = 0; i < drawnM; i++) {
        if (!there[k]?.[i]) {
          flush();
          continue;
        }
        lastY = y(at_[keyOf(i, k)] ?? 0) * (1 - sink);
        xs.push(xAt(i, span));
        ys.push(total - FOOT - lastY);
      }
      flush();
      one.runs = runs;
      const zero = total - FOOT - y(0) * (1 - sink);
      const round = (value: number): number => Math.round(value * 100) / 100;
      const [curve, alone] = [runs.map(pathOf).join(""), lones.map(([x, py]) => `M${round(x)} ${round(py)}h.01`).join("")];
      const area = options.filled ? runs.map((run) => `${pathOf(run)}L${round(run.xs.at(-1)!)} ${round(zero)}L${round(run.xs[0]!)} ${round(zero)}Z`).join("") : "";
      const opacity = String(round(1 - sink ** 3));
      for (const { group, curve: line, lone, fill } of one.paths) {
        write(line, "d", curve);
        write(lone, "d", alone);
        write(fill, "d", area);
        write(group, "opacity", opacity);
      }
      ends[k] = lastY;
    });
    drawEnds(ends);
    drawReading();
  }

  /** The numbers at the ends of the lines, with the names where there is room: each at the height of its last value, as far apart as they need. */
  function drawEnds(heights: readonly number[]): void {
    const items = base.items();
    const on = heights.map((_, k) => k).filter((k) => rest.isEnd || visible[k]);
    const places = apart(on.map((k) => heights[k]!), END_APART, END_HIGH / 2, rest.height + HEAD - END_HIGH / 2);
    on.forEach((k, j) => {
      put(drawn[k]!.label, "bottom", FOOT + places[j]!);
      if (rest.isEnd) put(items[k]!, "bottom", FOOT + places[j]! - END_HIGH / 2);
    });
  }

  /** The value of the curve that this series has at x, as px from the foot of the plot, or none where it has a gap. */
  function heightOf(k: number, x: number): number | null {
    for (const run of drawn[k]?.runs ?? []) {
      const found = yAt(run, x);
      if (found !== null) return HEAD + rest.height - found;
    }
    return null;
  }

  /** The numbers say the value that is read, and the latest while none is. They stand where they are. */
  function sayNumbers(): void {
    const i = at?.i ?? groups() - 1;
    drawn.forEach(({ label }, k) => {
      const value = valueAt(i, k);
      const text = value === null ? NONE : words.full(value, decimals);
      if (label.textContent !== text) label.textContent = text;
      label.classList.toggle("xpui-is-none", value === null);
      label.classList.toggle("xpui-is-gone", waits || isEmpty || !visible[k]);
    });
  }

  /** A point on each line that has a value there, and the cut: up to it the lines are lit. While nothing is read it is past their ends. */
  function drawReading(): void {
    if (!pulled) {
      put(stage, "--xpui-line-chart-lit-from", 0);
      put(stage, "--xpui-line-chart-lit-to", reader.now.cut!);
    }
    if (!at) return;
    const { i } = at;
    const x = reader.now.points!;
    drawn.forEach(({ dot }, k) => {
      const high = heightOf(k, x);
      const isShown = visible[k]! && high !== null && valueAt(i, k) !== null;
      dot.classList.toggle("xpui-is-gone", !isShown);
      if (!isShown) return;
      put(dot, "--xpui-line-chart-x", x);
      put(dot, "bottom", FOOT + high);
    });
  }

  /** The lines that are pointed at, or none: the others step back. */
  function paint(): void {
    drawn.forEach((one, k) => one.paths.forEach(({ group }) => group.classList.toggle("xpui-is-aside", pointed !== null && pointed !== k)));
    base.items().forEach((item, k) => item.classList.toggle("xpui-is-aside", pointed !== null && pointed !== k));
  }

  function measure(): void {
    const [width, height] = [stage.clientWidth, stage.clientHeight - FOOT - HEAD];
    if (width <= 0 || height <= 0) return;
    rest.width = width;
    rest.height = height;
    isRtl = view.getComputedStyle(stage).direction === "rtl";
    rest.start = base.gutter();
    const widths = base.nameWidths();
    // everything is written first, and then all the widths are read at once: the page is laid out once, not once for each word
    const items = base.items();
    rest.isEnd = series() > 1 && width >= ROOMY;
    for (const item of items) {
      const home = rest.isEnd ? stage : base.key;
      if (item.parentNode !== home) home.append(item);
      item.classList.toggle("xpui-is-end", rest.isEnd);
    }
    const all = data.series.flatMap(({ values }) => values).map((value) => (value === null ? "" : words.full(value, decimals)));
    const longest = all.reduce((most, text) => (text.length > most.length ? text : most), NONE);
    if (ruler.textContent !== longest) ruler.textContent = longest;
    root.classList.toggle("xpui-is-alone", series() === 1);
    put(stage, "--xpui-line-chart-size", series() > 1 ? BESIDE : width >= ROOMY ? ALONE.wide : ALONE.narrow);
    const [number, names] = [ruler.offsetWidth, Math.max(0, ...items.map((item) => item.offsetWidth))];
    rest.number = number;
    const beside = END_GAP + number + (series() > 1 ? SIGN : 0);
    if (rest.isEnd && rest.start + names + beside > width * 0.45) {
      rest.isEnd = false;
      for (const item of items) {
        base.key.append(item);
        item.classList.toggle("xpui-is-end", false);
      }
    }
    rest.right = width - beside - (rest.isEnd ? names + 8 : 0);
    put(stage, "--xpui-line-chart-right", rest.right);
    put(stage, "--xpui-line-chart-plot", height);
    put(stage, "--xpui-line-chart-width", width);
    for (const on of [svg, lit]) {
      on.setAttribute("width", String(Math.round(rest.right + PAD)));
      on.setAttribute("height", String(HEAD + height + FOOT));
    }
    put(stage, "--xpui-line-chart-plot-start", rest.start);
    put(stage, "--xpui-line-chart-number", number);
    rest.span = Math.max(1, rest.m - 1);
    if (!at) reader.set({ cut: past() });
    const m = rest.m;
    base.place(data.names.map((_, i) => (m === 1 ? rest.start + across() / 2 : xRest(i))), width, widths);
  }

  /** The scale from the lines that are shown. */
  function rescale(): void {
    const nothing = waits || data.series.every(({ values }) => values.every((value) => value === null));
    const values = nothing ? [] : data.series.flatMap(({ values }, k) => (visible[k] ? values : []));
    const scale = scaleAround(values, Math.round((stage.clientHeight - FOOT - HEAD) / STEP_PX), options.filled);
    [rest.lo, rest.hi] = [scale.lo, scale.hi];
    base.scale(scale, words);
  }

  function aim(how: "now" | "data"): void {
    const drawing = { lo: rest.lo, hi: rest.hi, span: rest.span };
    if (how === "now") return moving.set(drawing);
    const sinks = Object.fromEntries(data.series.map((_, k) => [`h ${k}`, visible[k] ? 0 : 1]));
    const targets: Record<string, number> = {};
    if (!waits) {
      data.series.forEach(({ values }, k) => {
        const last = values.findLast((value) => value !== null) ?? 0;
        for (let i = 0; i < drawnM; i++) targets[keyOf(i, k)] = (i < rest.m ? values[i] : last) ?? moving.now[keyOf(i, k)] ?? 0;
      });
    }
    // how many px one unit of each stands for, so that a movement runs until less than half a pixel is left
    const high = rest.height / Math.max(1e-9, rest.hi - rest.lo);
    const px: Record<string, number> = { lo: high, hi: high, span: across(), w: rest.height };
    for (const key of Object.keys(targets)) px[key] = high;
    for (const key of Object.keys(sinks)) px[key] = rest.height;
    moving.to({ ...drawing, ...targets }, springs.glide, px);
    moving.to({ ...sinks, w: waits ? 1 : 0 }, springs.touch, px);
  }

  /** Takes the data as it is now, and moves there from what is drawn. */
  function update(initial = false): void {
    const isFirst = rest.height === 0;
    const nothing = waits || data.series.every(({ values }) => values.every((value) => value === null));
    root.classList.toggle("xpui-is-loading", waits);
    root.setAttribute("aria-busy", String(waits));
    base.say(waits ? options.loading : nothing ? options.empty : "");
    decimals = decimalsOf(data);
    if (visible.length !== series()) visible = data.series.map(() => true);
    if (!waits || isFirst) rescale();
    base.name(data);
    retone();
    base.shown(visible);
    paint();
    ensureSeries();
    const [before, m] = [rest.m, groups()];
    const fresh: Record<string, number> = {};
    const lasts = data.series.map((_, k) => (before > 0 && there[k]?.[before - 1] ? moving.now[keyOf(before - 1, k)] : undefined));
    const was = there;
    drawnM = Math.max(m, drawnM);
    rest.m = m;
    rest.span = Math.max(1, m - 1);
    there = data.series.map(({ values }, k) =>
      Array.from({ length: drawnM }, (_, i) => {
        if (i >= m) return was[k]?.[i] ?? false;
        const value = values[i] ?? null;
        const key = keyOf(i, k);
        if (value === null) {
          if (!known.has(key)) fresh[key] = 0;
        } else if (!waits && (!known.has(key) || i >= before || !was[k]?.[i])) fresh[key] = (i >= before ? lasts[k] : undefined) ?? value;
        known.add(key);
        return value !== null;
      }),
    );
    data.series.forEach((_, k) => {
      if (!known.has(`h ${k}`)) fresh[`h ${k}`] = visible[k] ? 0 : 1;
      known.add(`h ${k}`);
    });
    const direct = initial && context.motion.reduced && !waits;
    if (!direct) moving.set(fresh);
    if (isFirst && waits) moving.set({ w: 1 });
    range.max = String(Math.max(0, m - 1));
    isEmpty = nothing;
    sayNumbers();
    if (nothing || (at && at.i >= m)) read(null);
    measure();
    if (direct) moving.set({ ...fresh, lo: rest.lo, hi: rest.hi, span: rest.span, w: 0 });
    else {
      if (isFirst) aim("now");
      aim("data");
    }
    tell();
  }

  /** What a screen reader says for the slider: also while nothing is read, so that it is true right after new data. */
  function tell(): void {
    if (groups() === 0) return;
    const i = at?.i ?? within(Number(range.value) || 0, groups() - 1);
    range.value = String(i);
    const said = data.series.map(({ name, values }) => `${series() > 1 ? `${name} ` : ""}${values[i] === null || values[i] === undefined ? options.missing : words.full(values[i]!, decimals)}`);
    range.setAttribute("aria-valuetext", `${data.names[i]}: ${said.join(", ")}`);
  }

  function setAt(i: number | null): void {
    if (i === (at?.i ?? null)) return;
    at = i === null ? null : { i, k: 0 };
    stage.classList.toggle("xpui-is-reading", at !== null);
    base.read(i, null);
    sayNumbers();
    if (at) tell();
    const detail: Read = at ? { name: data.names[at.i]!, values: data.series.map(({ name, values }) => ({ series: name, value: values[at!.i] ?? null })) } : { name: "", values: [] };
    root.dispatchEvent(new CustomEvent<Read>(READ, { detail, bubbles: true }));
  }

  /** Reads a real value, or none. Between two values the hand moves nothing: the points go along the lines from one to the next. */
  function read(next: At | null): void {
    if (next && (waits || isEmpty)) next = null;
    if (next?.i === at?.i) return;
    const isNew = at === null;
    setAt(next?.i ?? null);
    // the points begin where they are asked for. The cut comes in from the ends of the lines, and goes out there again
    if (next && isNew) reader.set({ points: xRest(next.i) });
    reader.to(next ? { points: xRest(next.i), cut: xRest(next.i) } : { cut: past() }, springs.touch, { points: 1, cut: 1 });
  }
  /** Behind the ends of the lines. */
  const past = (): number => rest.right + PAD;

  /** Judged by where the values are at rest, so nothing that moves can run away from the hand. */
  const find = (spot: Spot): At => ({ i: rest.m <= 1 ? 0 : within(Math.round(((startOf(spot) - rest.start) / across()) * (rest.m - 1)), rest.m - 1), k: 0 });

  /** Shows a line or hides it: it sinks to the base line, and the scale follows. The last one that is shown stays. */
  function show(k: number, on: boolean): void {
    if (k < 0 || k >= series() || visible[k] === on || (!on && shownCount() === 1)) return;
    visible[k] = on;
    base.shown(visible);
    sayNumbers();
    if (pulled) setPulled(pulled);
    if (!waits) {
      rescale();
      measure();
    }
    aim("data");
    root.dispatchEvent(new CustomEvent(SERIES, { detail: { series: data.series[k]!.name, shown: on }, bubbles: true }));
  }

  /** The stretch that was pulled: from one value to another. It stays lit while the rest steps back, until the next touch. */
  let pulled: { readonly a: number; readonly b: number } | null = null;

  const shortOf = (i: number): string => data.short?.[i] ?? data.names[i] ?? "";

  /** "Mar to Jul, +14°": the change of each line that is shown, from the first value to the second. */
  function setPulled(next: { readonly a: number; readonly b: number } | null): void {
    pulled = next && next.a !== next.b && next.a < groups() && next.b < groups() ? next : null;
    root.classList.toggle("xpui-is-pulled", pulled !== null);
    said.replaceChildren();
    if (pulled) {
      const { a, b } = pulled;
      const head = own.createElement("span");
      head.textContent = `${shortOf(a)} to ${shortOf(b)}`;
      said.append(head);
      const parts = data.series.flatMap(({ values }, k) => (visible[k] && values[a] != null && values[b] != null ? [{ k, text: changes.full(values[b]! - values[a]!, decimals) }] : []));
      for (const { k, text } of parts.length ? parts : [{ k: -1, text: options.missing }]) {
        const part = own.createElement("span");
        part.textContent = text;
        if (k >= 0 && series() > 1) tone(part, k);
        part.className = `${NAME}__change`;
        said.append(part);
      }
      said.classList.toggle("xpui-is-several", series() > 1);
    }
    if (pulled) drawStretch(moving.now.span ?? rest.span);
    else drawReading();
  }

  /** Where the pulled stretch lies at this moment. */
  function drawStretch(span: number): void {
    if (!pulled) return;
    const [from, to] = [xAt(pulled.a, span), xAt(pulled.b, span)].sort((x, y) => x - y);
    put(stage, "--xpui-line-chart-lit-from", from!);
    put(stage, "--xpui-line-chart-lit-to", to!);
  }

  // pulling: the mouse presses and goes sideways, a finger rests for a moment and then goes. Shift with the arrows does it by key.
  const PULL_PX = 5;
  const HOLD_MS = 350;
  let press: { readonly x: number; readonly a: number; isFinger: boolean; ready: boolean } | undefined;
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  signal.addEventListener("abort", () => clearTimeout(holdTimer));
  stage.addEventListener(
    "pointerdown",
    (event) => {
      clearTimeout(holdTimer);
      setPulled(null);
      const isTouch = event.pointerType === "touch";
      if (!isTouch && event.button !== 0) return void (press = undefined);
      const spot = pointIn(stage, event);
      press = { x: spot.x, a: find(spot).i, isFinger: isTouch, ready: !isTouch };
      if (isTouch) holdTimer = setTimeout(() => press && (press.ready = true), HOLD_MS);
    },
    { signal },
  );
  stage.addEventListener(
    "pointermove",
    (event) => {
      if (!press) return;
      const spot = pointIn(stage, event);
      const moved = Math.abs(spot.x - press.x) > (press.isFinger ? 6 : PULL_PX);
      // a finger that goes before it has rested is only reading
      if (press.isFinger && !press.ready) return moved ? void (press = undefined) : undefined;
      if (moved && (press.isFinger || event.buttons === 1)) setPulled({ a: press.a, b: find(spot).i });
    },
    { signal },
  );
  for (const end of ["pointerup", "pointercancel"]) stage.addEventListener(end, () => (press = undefined, clearTimeout(holdTimer)), { signal });
  range.addEventListener(
    "keydown",
    (event) => {
      const way = event.key === "ArrowRight" || event.key === "ArrowUp" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowDown" ? -1 : 0;
      if (event.shiftKey && way !== 0 && !event.altKey && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const a = pulled?.a ?? (at ?? last).i;
        const b = within((pulled?.b ?? a) + way * (isRtl && event.key.endsWith("t") ? -1 : 1), groups() - 1);
        read({ i: b, k: 0 });
        setPulled({ a, b });
      } else if (!["Shift", "Control", "Alt", "Meta", "Tab"].includes(event.key)) setPulled(null);
    },
    { signal },
  );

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
    lift: () => {}, // what was read last stays
    step: (along, up) => ({ i: within((at ?? last).i + along + up, groups() - 1), k: 0 }),
  });

  update(true);
  const fit = (): void => {
    const was = `${rest.width} ${rest.height} ${rest.start} ${rest.right} ${rest.number}`;
    measure();
    if (was !== `${rest.width} ${rest.height} ${rest.start} ${rest.right} ${rest.number}`) {
      if (!waits) rescale();
      measure(); // the steps of the scale are new, and the room they take may have changed
      aim("now");
      if (at) reader.set({ points: xRest(at.i), cut: xRest(at.i) });
    }
  };
  // the page may change its accent: the third and fourth line are chosen against it
  watchAccent(root, signal, () => (retone(), pulled && setPulled(pulled)));
  const watch = new view.ResizeObserver(() => {
    if (stage.clientWidth !== rest.width || stage.clientHeight !== rest.height + HEAD + FOOT) fit();
  });
  watch.observe(stage);
  const faces = own.fonts as FontFaceSet | undefined;
  if (faces?.status === "loading") void faces.ready.then(() => signal.aborted || fit());
  signal.addEventListener("abort", () => {
    watch.disconnect();
    base.release();
    root.classList.toggle("xpui-is-pulled", false);
    root.removeAttribute("data-xpui-drawn");
    root.removeAttribute("aria-busy");
    root.classList.toggle("xpui-is-loading", false);
  });

  return {
    /** Moves to new data. Without any, or while it is on its way, the scale and the names stay. */
    set(next: ChartData): void {
      waits = false;
      root.removeAttribute("data-xpui-state"); // or a mount after `destroy` would wait for good
      setPulled(null);
      data = cleaned(next);
      writeTable(table, data, words);
      update();
    },
    /** New data is on its way: the lines sink, and the scale and the names stay. */
    wait(): void {
      waits = true;
      setPulled(null);
      update();
    },
    /** Reads one value, as a hand would. `null` reads none. */
    read(i: number | null): void {
      read(i === null || groups() === 0 ? null : { i: within(i, groups() - 1), k: 0 });
    },
    /** Shows a line again, or hides it. The last one that is shown stays. */
    show,
  };
});
