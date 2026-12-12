import { createSprings } from "../../behaviours/springs.ts";
import type { PieceContext } from "../../core/runtime/index.ts";
import { defineSpring, type Spring } from "../../core/spring.ts";
import { springs } from "../../tokens/motion.ts";
import { clamp } from "./clock.ts";
import { daylightAt, type Daylight } from "./daylight.ts";
import { NAMED, NO_FIGURE, type Parts } from "./parts.ts";
import { bladeAt, cellsOf, cutAt, hourWidth, INSET, markAt, middleOf, openAt, parted, pitchOf, rowOf, under, type Cells, type Row, type Under } from "./row.ts";

export interface Shown {
  readonly time: number | undefined;
  readonly isTyping: boolean;
  /** What stands in the text field. */
  readonly text: string;
  readonly isOutside: (hour: number) => boolean;
}

export type Drawing = ReturnType<typeof createDrawing>;

/** The open place on its way to an hour, after a thumb has let go of one, and after a slide. */
const gliding = defineSpring(400, 1);
export const landing = defineSpring(576, 1);
export const settling = defineSpring(900, 1);
const lighting = defineSpring(900, 1);
const dimming = defineSpring(81, 1);
const fading = defineSpring(144, 1);

/** How much of its light a blade has at rest, and how many blades of light lie beside the one that is lit. */
const TRACE = { empty: 0.4, set: 0.28 };
const REACH = 2.1;
/** The light stays this long where the open place has gone. */
const LIT_MS = 220;
/** Between the figure and the words am and pm beside it. Their room is the figure's once someone types a letter. */
const BESIDE = 8;
/** Six blades share at least this much room, or only midnight and noon are named. */
const SIX = 58;

/** All that is seen: the row, the open place, their light and their movement. What a time may be is state.ts. */
export function createDrawing({ root, motion, signal }: Pick<PieceContext<object>, "root" | "motion" | "signal">, parts: Parts, hasHalves: boolean) {
  const { blades, lights, mirror, digits, halves, divide, all, one, ink, open, marks, tip, scale, above } = parts;
  let row: Row | undefined;
  let words = 0;
  let cells: Cells = cellsOf(60);
  let quiet: readonly HTMLElement[] = [];
  let last: Shown | undefined;
  /** Where the open place stands or is going. */
  let place = -1;
  let isHeld = false;
  let spring: Spring = gliding;
  let hasLetters = false;
  let said: { readonly words: string; readonly hour: number } | undefined;
  let pointed: typeof said;
  let dark: ReturnType<typeof setTimeout> | undefined;
  const opacities: string[] = [];

  // `lag` is what is left of the way to a finger that has caught the open place in the middle of a glide
  const start = { place: -1, lag: 0, minute: 0, glow: 0, lit: 0, part: 0, parted: 0, trace: TRACE.empty };
  const moving = createSprings({ root, motion, signal }, start, draw);

  function draw(now: Readonly<typeof start>): void {
    if (!row) return;
    const its = row;
    const at = clamp(now.place + now.lag, -1, 23);
    const bend = (x: number): number => (now.part < 0.01 ? x : parted(its, x, now.parted, now.part));
    blades.forEach(({ style }, hour) => {
      const { x, width } = bladeAt(its, at, hour);
      const left = bend(x);
      const isSeen = width >= 0.4;
      style.transform = `translateX(${left.toFixed(2)}px)`;
      style.width = `${isSeen ? (bend(x + width) - left).toFixed(2) : 0}px`;
      style.visibility = isSeen ? "" : "hidden";
      const opacity = (now.trace + (1 - now.trace) * now.glow * Math.exp(-(((hour - now.lit) / REACH) ** 2))).toFixed(2);
      if (opacity === opacities[hour]) return;
      opacities[hour] = opacity;
      lights[hour]!.style.opacity = opacity;
    });
    const x = openAt(its, at);
    const left = bend(x);
    open.style.transform = `translateX(${left.toFixed(2)}px)`;
    open.style.width = `${(bend(x + its.open) - left).toFixed(2)}px`;
    marks.forEach(({ style }, i) => (style.transform = `translateX(${markAt(its, at, NAMED[i]!).toFixed(2)}px)`));
    if (cells.count === 0) return;
    const cut = cutAt(its, cells, now.minute);
    one.style.setProperty("--xpui-time-picker-cut-left", `${cut.left.toFixed(2)}px`);
    one.style.setProperty("--xpui-time-picker-cut-right", `${cut.right.toFixed(2)}px`);
  }

  function paint(time: number | undefined): void {
    for (const ground of ["light", "dark"] as const) {
      const light = time === undefined ? undefined : daylightAt(time, ground);
      const put = (on: HTMLElement, part: keyof Daylight): void => {
        if (light) on.style.setProperty(`--xpui-pair-${ground}`, light[part]);
        else on.style.removeProperty(`--xpui-pair-${ground}`);
      };
      put(open, "field");
      put(ink, "ink");
      for (const unchosen of [halves, all]) put(unchosen, "quiet");
      for (const box of [one, digits]) put(box, "box"); // in the field one types in, it lies under what is selected
    }
  }

  /** The word of the chosen minute, if one stands there: it changes as a whole, and the box comes to it. */
  function choose(): void {
    const { minutes } = cells;
    const on = last?.time === undefined ? -1 : minutes.indexOf(Math.min(last.time % 60, minutes.at(-1) ?? 0));
    quiet.forEach((minute, i) => minute.toggleAttribute("data-xpui-on", i === on));
  }

  /** What is typed is always seen whole: it takes the room of am and pm, and then it gets smaller. */
  function fit(): void {
    if (!row || !last) return;
    const { isTyping, text } = last;
    mirror.textContent = text || NO_FIGURE;
    hasLetters = isTyping && /\p{L}/u.test(text);
    root.toggleAttribute("data-xpui-letters", hasLetters);
    digits.style.setProperty("--xpui-time-picker-fit", "1");
    if (!isTyping) return;
    const room = row.open - 2 * INSET - (hasHalves && !hasLetters ? words + BESIDE : 0);
    digits.style.setProperty("--xpui-time-picker-fit", Math.min(1, room / Math.max(1, mirror.offsetWidth)).toFixed(3));
  }

  function light(hour: number): void {
    clearTimeout(dark);
    if (moving.now.glow < 0.02) moving.set({ lit: hour });
    moving.to({ lit: hour }, springs.track);
    moving.to({ glow: 1 }, lighting);
  }
  function dim(after = 0): void {
    clearTimeout(dark);
    dark = setTimeout(() => moving.to({ glow: 0 }, dimming), after);
  }
  signal.addEventListener("abort", () => clearTimeout(dark));

  function tell(): void {
    const its = pointed ?? said;
    root.toggleAttribute("data-xpui-tells", its !== undefined);
    if (!its) return;
    tip.textContent = its.words;
    if (row) tip.style.setProperty("--xpui-time-picker-x", `${middleOf(row, place, its.hour).toFixed(1)}px`);
  }

  function show(shown: Shown): void {
    const isFirst = last === undefined;
    const was = last?.time;
    const { time, text, isTyping } = shown;
    const isSameText = last?.text === text && last.isTyping === isTyping;
    last = shown;
    blades.forEach((blade, hour) => blade.toggleAttribute("data-xpui-outside", shown.isOutside(hour)));
    if (!isSameText) fit();
    if (time === was && !isFirst) return;
    choose();
    paint(time); // the figure, its colour and its minute are one thing, and change in one go

    if (time === undefined || was === undefined) moving.set({ minute: (time ?? 0) % 60 }); // nobody saw where the box was
    else moving.to({ minute: time % 60 }, springs.track);
    const trace = time === undefined ? TRACE.empty : TRACE.set;
    const hour = time === undefined ? -1 : Math.floor(time / 60);
    if (isFirst) {
      place = hour;
      return moving.set({ place, trace });
    }
    moving.to({ trace }, fading);
    if (!isHeld) go(hour);
  }

  function go(hour: number): void {
    if (hour === place) return;
    if (!isHeld && !pointed) {
      if (hour >= 0) light(hour);
      dim(LIT_MS);
    }
    place = hour;
    moving.to({ place }, spring);
    tell();
  }

  return {
    show,
    get place() {
      return place;
    },
    /** From one hour to the next, for a hand on the open place. */
    get pitch() {
      return row ? pitchOf(row, 0) : 1;
    },
    /** The way through a whole hour on its minutes. */
    get hour() {
      return row ? hourWidth(row) : 1;
    },

    /** The minutes that are shown, one mark for each step. */
    divide(into: Cells): void {
      cells = into;
      quiet = divide(cells);
      choose();
      draw(moving.now);
    },
    /** The size of the row, and the width of the wider word of am and pm, in their own pixels. */
    measure(width: number, height: number, word: number): void {
      if (!(width > 0) || (row?.width === width && row.height === height && words === word)) return;
      words = word;
      row = rowOf(width, height, words);
      root.style.setProperty("--xpui-time-picker-words", `${words.toFixed(2)}px`);
      root.style.setProperty("--xpui-time-picker-open", `${row.open}px`);
      root.style.setProperty("--xpui-time-picker-row", `${width}px`);
      scale.toggleAttribute("data-xpui-few", pitchOf(row, 0) * 6 < SIX);
      fit();
      tell();
      draw(moving.now);
    },
    under: (spot: { readonly x: number; readonly y: number }): Under | undefined =>
      row && under(row, place, spot, last?.time === undefined ? undefined : cells, hasHalves && !hasLetters),

    /** A hand has the open place: it goes exactly where the hand goes, and what was left of a glide runs out beside that. */
    hold(to: number): void {
      if (!isHeld) {
        isHeld = true;
        moving.set({ lag: moving.now.place + moving.now.lag - to, place: to });
        moving.to({ lag: 0 }, settling);
      }
      place = to;
      moving.set({ place: to });
      light(to);
    },
    /** The hand is gone, and the open place goes on to the hour of its time. */
    release(): void {
      if (!isHeld) return;
      isHeld = false;
      spring = settling;
      go(last?.time === undefined ? -1 : Math.floor(last.time / 60));
      spring = gliding;
    },
    /** What happens in `action` moves the open place in another way than a glide. */
    with(its: Spring, action: () => void): void {
      spring = its;
      action();
      spring = gliding;
    },

    light,
    dim,
    /** A mouse is over an hour, which is named below the row. */
    point(words?: string, hour = 0): void {
      const isOver = words !== undefined;
      if (!isOver && !pointed) return;
      pointed = isOver ? { words, hour } : undefined;
      tell();
      if (isOver) light(hour);
      else dim();
    },
    /** A mouse is over a minute. */
    pointMinute(cell?: number): void {
      quiet.forEach((minute, i) => minute.toggleAttribute("data-xpui-near", i === cell));
    },
    /** A limit, named at its hour for as long as it is said. */
    say(words?: string, hour = 0): void {
      said = words === undefined ? undefined : { words, hour };
      tell();
    },
    /** Over a thumb, in place of the label. It stands at `x`, or goes. */
    above(words?: string, x = 0): void {
      root.toggleAttribute("data-xpui-held", words !== undefined);
      if (words === undefined) return;
      above.textContent = words;
      above.style.setProperty("--xpui-time-picker-x", `${x.toFixed(1)}px`);
    },
    /** The row opens at an hour under a thumb, and closes again. */
    part(hour?: number): void {
      if (hour === undefined || !row) return moving.to({ part: 0 }, springs.touch);
      const at = middleOf(row, place, hour);
      if (moving.now.part < 0.02) moving.set({ parted: at });
      moving.to({ parted: at }, springs.track);
      moving.to({ part: 1 }, springs.touch);
    },
  };
}
