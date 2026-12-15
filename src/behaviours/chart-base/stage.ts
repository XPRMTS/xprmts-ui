import type { ChartData, Words } from "./data.ts";
import { namesBeside, namesShown, type Place } from "./names.ts";
import type { Scale } from "./scale.ts";

/** Under the drawing, for the names, and over it, for a number on the highest bar. In px. */
export const FOOT = 24;
export const HEAD = 28;
const BESIDE_SCALE = 10;

/** Writes a number of the drawing, if it has changed. */
export function put(on: HTMLElement & { wrote?: Record<string, string> }, name: "bottom" | "height" | `--${string}`, value: number, unit = "px"): void {
  const wrote = (on.wrote ??= {});
  const text = `${Math.round(value * 100) / 100}${unit}`;
  if (wrote[name] === text) return;
  wrote[name] = text;
  on.style.setProperty(name, text);
}

export interface Stage {
  readonly frame: HTMLElement;
  readonly stage: HTMLElement;
  /** What the lines of the scale are in. They part where a number stands. */
  readonly lines: HTMLElement;
  /** The names of the series, above the drawing. With a legend they are buttons. */
  readonly key: HTMLElement;
  /** The names that were made by the last `name`, in the order of the series. */
  items(): readonly HTMLElement[];
  readonly range: HTMLInputElement;
  make(name: string, parent: HTMLElement): HTMLElement;
  /** New words: the names of the series and under the axis. */
  name(data: ChartData): void;
  /** The steps of the scale. Those that stay keep their place, the others go. */
  scale(scale: Scale, words: Words): void;
  /** How wide the scale is, with the room beside it. */
  gutter(): number;
  /** Puts the steps where they are at this moment. `at` is in px from the zero of the drawing. */
  drawSteps(at: (value: number) => number): void;
  /** Keeps back the names that are still past the end while the row gets longer or shorter. */
  drawNames(start: number, cell: number): void;
  /** Decides which names there is room for, with the middle of each from the start. `wide` is the whole drawing. */
  place(middles: readonly number[], wide: number, widths?: readonly number[]): void;
  /** How wide each name is. Read this before anything is written, and give it to `place`, so that the page is laid out once. */
  nameWidths(): number[];
  read(i: number | null, k: number | null): void;
  /** With a legend: which of the series are shown. The others are marked as pressed out. */
  shown(shown: readonly boolean[]): void;
  /** One sentence in the middle, or none. */
  say(words: string): void;
  /** Takes the drawing away and puts the table back where it was. */
  release(): void;
}

/** What a legend does when its names are pressed or pointed at. A chart without one has plain names. */
export interface Legend {
  press(k: number): void;
  /** `null` when the pointer has gone. */
  point(k: number | null): void;
}

/** What a chart of this family is drawn on: title, names of the series, scale, names under the axis. `as` starts its classes and its numbers. */
export function buildStage(root: HTMLElement, as: string, title: string, legend?: Legend): Stage {
  const own = root.ownerDocument;
  const make = (name: string, parent: HTMLElement, tag = "span"): HTMLElement => {
    const made = own.createElement(tag);
    made.className = `${as}__${name}`;
    parent.append(made);
    return made;
  };
  // the table is read by a screen reader and never seen: in a box of 1px with its own position and clip, so that it never makes a page or a card longer
  const table = root.querySelector("table");
  const keep = table ? make("keep", root, "div") : undefined;
  if (table) keep!.append(table);
  const frame = make("frame", root, "div");
  const top = make("top", frame, "div");
  const heading = make("title", top);
  // the table says all of it; but buttons are not hidden from a screen reader
  (legend ? heading : top).setAttribute("aria-hidden", "true");
  heading.textContent = title;
  const key = make("key", top);
  const stage = make("stage", frame, "div");
  const drawing = make("drawing", stage, "div");
  drawing.setAttribute("aria-hidden", "true");
  const lines = make("lines", drawing);
  const said = make("say", stage, "p");
  said.setAttribute("role", "status");
  const range = make("range", stage, "input") as HTMLInputElement;
  range.type = "range";
  range.min = "0";
  range.setAttribute("aria-label", title);

  const steps = new Map<number, { readonly line: HTMLElement; readonly says: HTMLElement; gone: boolean }>();
  let names: HTMLElement[] = [];
  let items: HTMLElement[] = [];
  let places: Place[] = [];
  let shown: ReadonlySet<number> = new Set();
  let isRead: number | null = null;
  let across = Infinity;

  function show(): void {
    const seen = isRead === null ? shown : namesBeside(shown, places, isRead);
    names.forEach((name, i) => {
      name.classList.toggle("xpui-is-out", !seen.has(i));
      name.classList.toggle("xpui-is-read", i === isRead);
    });
  }

  return {
    frame,
    stage: drawing,
    lines,
    key,
    items: () => items,
    range,
    make,
    name({ names: full, short = full, series }) {
      // the same names stay as they are, so that a button that has the focus keeps it
      const same = series.length > 1 && items.length === series.length && items.every((item, k) => item.textContent === series[k]!.name);
      if (!same) {
        for (const item of items) item.remove();
        items = [];
      }
      if (series.length > 1 && !same) {
        series.forEach(({ name }, k) => {
          const item = make("series", key, legend ? "button" : "span");
          item.style.setProperty(`--${as}-tone`, `var(--${as}-${k + 1})`);
          item.textContent = name;
          if (legend) {
            item.setAttribute("type", "button");
            item.setAttribute("aria-pressed", "true");
            item.addEventListener("click", () => legend.press(k));
            for (const [on, point] of [["pointerenter", k], ["focus", k], ["pointerleave", null], ["blur", null]] as const) item.addEventListener(on, () => legend.point(point));
          }
          items.push(item);
        });
      }
      const old = names;
      names = short.map((text, i) => {
        const was = old[i];
        if (was?.textContent === text) return was;
        const name = make("name", drawing);
        name.classList.toggle("xpui-is-out", true); // until there is found to be room for it
        name.style.setProperty(`--${as}-i`, String(i));
        name.textContent = text;
        return name;
      });
      for (const name of old) if (!names.includes(name)) name.remove();
    },
    scale(scale, words) {
      for (const [value, step] of steps) {
        if (step.gone) {
          // out of sight since the last change
          step.line.remove();
          step.says.remove();
          steps.delete(value);
          continue;
        }
        step.gone = !scale.steps.includes(value);
      }
      for (const value of scale.steps) {
        const { line, says } = steps.get(value) ?? { line: make("line", lines), says: make("says", drawing) };
        if (!steps.has(value)) for (const part of [line, says]) part.classList.toggle("xpui-is-out", true);
        says.textContent = words.scale(value);
        line.classList.toggle("xpui-is-zero", value === 0);
        line.classList.toggle("xpui-is-base", value === scale.lo);
        steps.set(value, { line, says, gone: false });
      }
      // between two lines, so that none runs through the words
      const middle = Math.floor((scale.steps.length - 1) / 2);
      said.style.setProperty(`--${as}-middle`, String((middle + 0.5) / (scale.steps.length - 1)));
    },
    gutter: () => Math.max(0, ...[...steps.values()].filter(({ gone }) => !gone).map(({ says }) => says.offsetWidth)) + BESIDE_SCALE,
    drawSteps(at) {
      for (const [value, { line, says }] of steps) for (const part of [line, says]) put(part, "bottom", FOOT + Math.round(at(value)));
    },
    drawNames(start, cell) {
      names.forEach((name, i) => name.classList.toggle("xpui-is-beyond", start + cell * (i + 0.5) > across));
    },
    nameWidths: () => names.map((name) => name.offsetWidth),
    place(middles, wide, widths = names.map((name) => name.offsetWidth)) {
      across = wide;
      places = names.map((name, i) => {
        const its = widths[i] ?? 0;
        const at = Math.max(its / 2, Math.min(wide - its / 2, middles[i] ?? 0));
        put(name, `--${as}-shift`, at - (middles[i] ?? 0));
        return { at, wide: its };
      });
      shown = namesShown(places);
      show();
      // they were measured while they could not be seen, so now they fade in
      for (const { line, says, gone } of steps.values()) for (const part of [line, says]) part.classList.toggle("xpui-is-out", gone);
    },
    read(i, k) {
      isRead = i;
      show();
      items.forEach((item, its) => item.classList.toggle("xpui-is-aside", k !== null && k !== its && k < items.length));
    },
    shown(shown) {
      items.forEach((item, k) => {
        item.setAttribute("aria-pressed", String(shown[k] !== false));
        item.classList.toggle("xpui-is-off", shown[k] === false);
      });
    },
    say(words) {
      said.textContent = words;
    },
    release() {
      frame.remove();
      if (table && keep) {
        root.append(table);
        keep.remove();
      }
    },
  };
}
