import { createSprings } from "../../behaviours/springs.ts";
import type { PieceContext } from "../../core/runtime/index.ts";
import { defineSpring, type Spring } from "../../core/spring.ts";
import { springs } from "../../tokens/motion.ts";
import { clamp, type Half } from "./clock.ts";
import { cssOf, lightAt } from "../../behaviours/sky.ts";
import { daylightAt, glowOf, slitAt, sunOf, type Daylight } from "./daylight.ts";
import { NO_FIGURE, type Parts } from "./parts.ts";
import { asideOf, besideOf, bladeAt, cellOf, cellsOf, fanned, gripAfter, gripAt, hourWidth, isInTheWay, middleOf, openAt, parted, pitchOf, riseOf, rowOf, skyIn, slideAt, under, type Cells, type Row, type Under } from "./row.ts";

export interface Shown {
  readonly time: number | undefined;
  /** am or pm, which can be chosen before there is a time. */
  readonly half: Half | undefined;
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
/** The glow has run out this many times the size of the sun away from it. */
const FAR = 4;
/** The line between two hours, and as much again by which a blade reaches under the next one, so that the page never shows between them. */
const SEAM = 1;
/** How far the blades beside a moving open place fan out, and how much more the ones it is going to. */
const FAN = { both: 0.5, ahead: 0.38 };
/** In a hand the sun is this much larger. */
const WAKES = 0.1;
/** The stars turn by this much in an hour. */
const STARS = 5;
/** Hours from midnight, before it and after. */
const turned = (minute: number): number => (minute > 720 ? minute - 1440 : minute) / 60;
/** A new figure comes in from this far, as a share of its size, and comes to rest like something with weight. */
const ROLL = 0.2;
const rolling = defineSpring(420, 0.94);
/** What is drawn of an empty row below the sign that it is one: the figure leaves the hint this much. */
const HINT = 27;
/** A name such as :45 is this wide, as a share of its size, with the room on both sides. */
const NAME = 2.1;

/** All that is seen: the row, the open place and their movement. What a time may be is state.ts. */
export function createDrawing({ root, motion, signal }: Pick<PieceContext<object>, "root" | "motion" | "signal">, parts: Parts, hasHalves: boolean) {
  const { blades, mirror, clear, divide, minutes, stars, turning, glow, sun, open, tip, above } = parts;
  let row: Row | undefined;
  /** The widths of the wider word of am and pm, the figure and Clear, as they stand on the screen. */
  let wide = { word: 0, figure: 0, clear: 0 };
  let cells: Cells = cellsOf(60);
  let marks: readonly HTMLElement[] = [];
  let names: readonly (HTMLElement | undefined)[] = [];
  let isNarrow = false;
  /** The figures of the time, the last one first: 9:55 and 10:00 have the same minutes. */
  let figures: readonly HTMLElement[] = [];
  let drawn: Daylight | undefined;
  const lit = new Set<HTMLElement>();
  /** The blades that are only partly out beside the open place. */
  const coming = new Set<number>();
  const isAfter: boolean[] = [];
  let last: Shown | undefined;
  /** Where the open place stands or is going. */
  let place = -1;
  let isHeld = false;
  /** Where in an hour that opens the pointer is, and whether nothing moves the blades. */
  let pointedAt = 0;
  let isCalm = true;
  let spring: Spring = gliding;
  let isAtOnce = false;
  let hasLetters = false;
  let said: { readonly words: string; readonly hour: number } | undefined;
  let pointed: typeof said;

  // `lag` is what is left of the way to a finger that has caught the open place in the middle of a glide
  // `light` is the minute whose light is seen. `held` and `way` say that a hand moves the day, and to which side. `calm` is how much the edges stand on whole pixels. The rest are how far each figure still has to roll
  const start = { place: -1, lag: 0, minute: 0, part: 0, parted: 0, light: 0, held: 0, way: 0, calm: 1, roll0: 0, roll1: 0, roll2: 0, roll3: 0, roll4: 0 };
  const rolls = ["roll0", "roll1", "roll2", "roll3", "roll4"] as const;
  const moving = createSprings({ root, motion, signal }, start, draw);

  /** On a whole pixel of the screen: between two of them a seam would be one dark row and one that is half of it. */
  const onPixel = (x: number): number => {
    const fine = root.ownerDocument.defaultView?.devicePixelRatio || 1;
    return Math.round(x * fine) / fine;
  };
  /** A seam of one and a half pixels is one, not two: at 150 % it stays a fine line. */
  const seamOf = (x: number): number => {
    const fine = root.ownerDocument.defaultView?.devicePixelRatio || 1;
    return Math.ceil(x * fine - 0.5) / fine;
  };

  /** How many pixels one unit stands for, where that is many: a movement ends with less than half a pixel left, and is never cut off before. */
  const px = () => {
    if (!row) return {};
    const { width, open, height } = row;
    const fan = (width - open) / 4; // furthest in the middle of the closed ones
    return { place: pitchOf(row, 0), lag: pitchOf(row, 0), light: (open + 2 * height) / 720, held: fan, way: FAN.ahead * fan, part: 7 };
  };

  function draw(now: Readonly<typeof start>): void {
    if (!row) return;
    const its = row;
    const at = clamp(now.place + now.lag, -1, 23);
    // while the blades move they go between the pixels, or they would tremble, and the way onto one is a little movement of its own
    const isStill = !isHeld && now.place === place && now.lag === 0 && now.held === 0 && (now.part === 0 || (now.part === 1 && now.parted === pointedAt));
    if (isStill !== isCalm) {
      isCalm = isStill;
      moving.to({ calm: isStill ? 1 : 0 }, springs.touch);
    }
    const settled = (x: number): number => x + (onPixel(x) - x) * now.calm;
    const bend = (x: number): number => {
      const to = now.part < 0.01 ? x : parted(its, at, x, now.parted, now.part);
      return settled(now.held === 0 ? to : fanned(its, at, to, now.held * (FAN.both - FAN.ahead * now.way), now.held * (FAN.both + FAN.ahead * now.way)));
    };
    blades.forEach(({ style }, hour) => {
      const { x, width } = bladeAt(its, at, hour);
      const left = bend(x);
      const isSeen = width >= 0.4;
      if ((hour > at) !== isAfter[hour]) blades[hour]!.toggleAttribute("data-xpui-after", (isAfter[hour] = hour > at));
      style.transform = `translateX(${left.toFixed(2)}px)`;
      style.width = `${isSeen ? (bend(x + width) - left + onPixel(SEAM)).toFixed(2) : 0}px`;
      style.visibility = isSeen ? "" : "hidden";
      const share = Math.abs(at - hour);
      const isComing = isSeen && last?.time !== undefined && share < 1;
      if (!isComing && !coming.delete(hour)) return;
      if (isComing) coming.add(hour);
      style.setProperty("--xpui-time-picker-sky", isComing ? slitAt(hour, share, now.light) : slitAt(hour));
      if (isComing) style.setProperty("--xpui-time-picker-seam", `${seamOf(SEAM * share).toFixed(2)}px`);
      else style.removeProperty("--xpui-time-picker-seam");
    });
    const left = settled(openAt(its, at));
    open.style.transform = `translateX(${left.toFixed(2)}px)`;
    figures.forEach(({ style }, i) => (style.transform = now[rolls[i]!] ? `translateY(${now[rolls[i]!].toFixed(4)}em)` : ""));
    if (its.minutes) marks.forEach(({ style }, i) => style.setProperty("--xpui-time-picker-rise", riseOf(cells, i, now.minute).toFixed(3)));
    shine(its, at, left, bend, now.light, 1 + WAKES * now.held);
  }

  /** One sky behind the whole row: the open place is a window on it, and each blade beside it a slit that has its share of the same sun. */
  function shine(its: Row, at: number, left: number, bend: (x: number) => number, minute: number, awake: number): void {
    for (const blade of lit) blade.style.removeProperty("--xpui-time-picker-light");
    lit.clear();
    if (last?.time === undefined) return drawn && dark();
    const day = daylightAt(minute);
    if (day !== drawn) {
      drawn = day;
      const { sky, field, ink, quiet, veil } = day;
      for (const [name, value] of Object.entries({ sky, field, ink, quiet, veil, sun: cssOf(day.sun) })) open.style.setProperty(`--xpui-time-picker-${name}`, value);
    }
    const { body, along, height } = lightAt(minute);
    const size = its[body] * awake;
    const { x, y } = skyIn(its, its[body], along, height);
    sun.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${size.toFixed(2)})`;
    glow.style.background = glowOf(day, x, y, its.sun * awake);
    stars.hidden = day.night === 0;
    stars.style.opacity = day.night.toFixed(2);
    if (day.night > 0) {
      turning.style.transform = `rotate(${(turned(minute) * STARS).toFixed(2)}deg)`;
      stars.style.setProperty("--xpui-time-picker-moon", `${x.toFixed(1)}px ${y.toFixed(1)}px`);
      stars.style.setProperty("--xpui-time-picker-moon-size", `${size.toFixed(1)}px`);
    }
    const [middle, far] = [left + x, its.sun * FAR * awake];
    blades.forEach((blade, hour) => {
      const { x: from, width } = bladeAt(its, at, hour);
      const start = bend(from);
      if (width < 0.4 || middle - start < -far || middle - start - width > far) return;
      lit.add(blade);
      blade.style.setProperty("--xpui-time-picker-light", `${sunOf(day, middle - start, y, size)}, ${glowOf(day, middle - start, y, its.sun * awake)}`);
    });
  }

  /** Without a time there is no light in the open place, and nothing of the last one stays behind. */
  function dark(): void {
    drawn = undefined;
    for (const name of ["sky", "field", "ink", "quiet", "veil", "sun"]) open.style.removeProperty(`--xpui-time-picker-${name}`);
    stars.style.opacity = turning.style.transform = sun.style.transform = glow.style.background = "";
  }

  dark();

  /** The figures stand one by one, so each can come in when it changes. A later time comes up from below, an earlier one down from above. */
  function write(text: string, way: number): void {
    const before = figures.map((figure) => figure.textContent);
    figures = Array.from(text, (letter) => {
      const figure = mirror.ownerDocument.createElement("span");
      figure.className = "xpui-time-picker__letter";
      figure.textContent = letter;
      return figure;
    }).reverse();
    mirror.replaceChildren(...figures.toReversed());
    rolls.forEach((roll, i) => {
      if (way === 0 || !figures[i] || figures[i].textContent === before[i]) return;
      moving.set({ [roll]: way * ROLL });
      moving.to({ [roll]: 0 }, rolling);
    });
  }

  /** A name has no room in its own blade, and reaches into the next one. */
  function narrow(): void {
    minutes.toggleAttribute("data-xpui-makes-way", row !== undefined && isInTheWay(row));
    minutes.hidden = !row?.minutes || cells.count === 0;
    isNarrow = row !== undefined && hourWidth(row) / cells.count < NAME * row.small;
    minutes.toggleAttribute("data-xpui-narrow", isNarrow);
    choose();
  }

  /** The mark the chosen minute falls into. */
  function choose(): void {
    const on = last?.time === undefined ? -1 : cellOf(cells, last.time % 60);
    marks.forEach((minute, i) => minute.toggleAttribute("data-xpui-on", i === on));
    names.forEach((name, i) => name?.toggleAttribute("data-xpui-on", i === on || (isNarrow && i === on - 1)));
  }

  /** What is typed is always seen whole: it takes the room of am and pm, and then it gets smaller. */
  function fit(): void {
    if (!row || !last) return;
    const { isTyping, text } = last;
    hasLetters = isTyping && /\p{L}/u.test(text);
    root.toggleAttribute("data-xpui-letters", hasLetters);
    root.style.setProperty("--xpui-time-picker-fit", "1");
    if (last.time === undefined && !isTyping) return root.style.setProperty("--xpui-time-picker-fit", Math.min(1, (row.height - 2 * HINT) / 0.727 / row.figure).toFixed(3));
    if (!isTyping) return;
    const room = row.open - 2 * row.inset - (hasHalves && !hasLetters ? besideOf(row, wide.word) : 0);
    root.style.setProperty("--xpui-time-picker-fit", Math.min(1, room / Math.max(1, mirror.offsetWidth)).toFixed(3));
  }

  /** The row opens at an hour under a pointer, and closes again. */
  function part(hour?: number): void {
    if (hour === undefined || !row) return moving.to({ part: 0 }, springs.touch, px());
    const at = (pointedAt = middleOf(row, place, hour));
    if (moving.now.part < 0.02) moving.set({ parted: at });
    moving.to({ parted: at }, springs.track, { parted: 1 });
    moving.to({ part: 1 }, springs.touch, px());
  }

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
    if (!isSameText) {
      write(text || NO_FIGURE, isFirst || isAtOnce || isTyping || time === undefined || was === undefined ? 0 : Math.sign(time - was));
      fit();
    }
    if (time === was && !isFirst) return;
    choose();
    if (time === undefined || was === undefined || isAtOnce) {
      moving.set({ minute: (time ?? 0) % 60, light: time ?? 0 }); // nobody saw where they were
    } else {
      moving.to({ minute: time % 60 }, springs.track);
      moving.to({ light: time }, isHeld ? springs.follow : spring, px()); // the sun has some weight
    }
    const hour = time === undefined ? -1 : Math.floor(time / 60);
    if (isFirst) {
      place = hour;
      return moving.set({ place });
    }
    if (!isHeld) go(hour);
  }

  function go(hour: number): void {
    if (hour === place) return;
    place = hour;
    if (isAtOnce) moving.set({ place });
    else moving.to({ place }, spring, px());
    tell();
  }

  return {
    show,
    /** The way through a whole hour on its minutes. */
    get hour() {
      return row ? hourWidth(row) : 1;
    },

    /** The minutes that are shown, one mark for each step. */
    divide(into: Cells): void {
      cells = into;
      ({ marks, names } = divide(cells));
      narrow();
      draw(moving.now);
    },
    /** The size of the row, and the widths of the words in the open place, in their own pixels. */
    measure(width: number, height: number, widths: typeof wide): void {
      const isSame = row?.width === width && row.height === height && wide.word === widths.word;
      wide = widths;
      if (!(width > 0) || isSame) return;
      row = rowOf(width, height, hasHalves ? wide.word || 1 : 0);
      for (const name of ["open", "figure", "word", "band", "minutes", "inset", "small"] as const) root.style.setProperty(`--xpui-time-picker-${name}`, `${row[name].toFixed(2)}px`);
      for (const [name, px] of Object.entries({ seam: seamOf(SEAM), lap: onPixel(SEAM) })) root.style.setProperty(`--xpui-time-picker-${name}`, `${px.toFixed(3)}px`);
      drawn = undefined;
      root.style.setProperty("--xpui-time-picker-row", `${width}px`);
      root.style.setProperty("--xpui-time-picker-aside", `${asideOf(row, hasHalves ? wide.word : 0).toFixed(2)}px`);
      narrow();
      fit();
      tell();
      draw(moving.now);
    },
    under: (spot: { readonly x: number; readonly y: number }): Under | undefined =>
      row &&
      under(row, place, spot, {
        cells: last?.time === undefined || (last.isTyping && isInTheWay(row)) ? undefined : cells,
        halves: hasHalves && !hasLetters ? { figure: wide.figure, words: wide.word, below: last?.half ?? "pm" } : undefined,
        clear: clear.hidden ? undefined : wide.clear,
      }),

    /** Takes hold of a time at a place. What it gives says which time a slide from there has come to. */
    grip(from: number, time: number | undefined): (x: number) => number {
      if (!row) return () => time ?? 0;
      const its = row;
      let grip = gripAt(its, from, time);
      return (x) => ((grip = gripAfter(its, grip, x)), slideAt(its, grip, x));
    },
    /** A hand has the open place: it goes where the time goes, between two hours too, and the first way there is eased. */
    hold(to: number): void {
      if (!isHeld) {
        isHeld = true;
        moving.set({ lag: moving.now.place + moving.now.lag - to, place: to });
        moving.to({ lag: 0 }, settling, px());
      }
      if (!motion.reduced) {
        if (to !== place) moving.to({ way: Math.sign(to - place) }, springs.glide, px());
        moving.to({ held: 1 }, springs.sheet, px());
      }
      place = to;
      moving.set({ place: to });
    },
    /** The hand is gone, and the open place goes on to the hour of its time. */
    release(): void {
      if (!isHeld) return;
      isHeld = false;
      moving.to({ held: 0, way: 0 }, springs.sheet, px());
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

    /** What happens in `action` is there without a movement. */
    atOnce(action: () => void): void {
      isAtOnce = true;
      action();
      isAtOnce = false;
    },

    part,
    /** A mouse is over an hour, which opens and is named below the row. */
    point(words?: string, hour = 0): void {
      const isOver = words !== undefined;
      if (!isOver && !pointed) return;
      pointed = isOver ? { words, hour } : undefined;
      tell();
      part(isOver ? hour : undefined);
    },
    /** A mouse is over a minute. */
    pointMinute(cell?: number): void {
      marks.forEach((minute, i) => minute.toggleAttribute("data-xpui-near", i === cell));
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
  };
}
