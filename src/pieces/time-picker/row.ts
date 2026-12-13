import { clamp } from "./clock.ts";

/**
 * Where everything in the row stands, in its own pixels. The day is 24 blades with one open place in it. `place` says where:
 * -1 is before the day, while there is no time, then the hour it stands in, or a fraction of one while it moves.
 */
export interface Row {
  readonly width: number;
  readonly height: number;
  /** The width of the open place. */
  readonly open: number;
  /** The size of the type: the time, and am or pm beside it. */
  readonly figure: number;
  readonly word: number;
  /** Between the small things and the sides of the open place. */
  readonly inset: number;
  /** What is free above the time, and as much below it. */
  readonly band: number;
  /** The size of the small words. On a large stage they grow along. */
  readonly small: number;
  /** How high the minutes are, along the lower edge. */
  readonly minutes: number;
  /** How far it is from the middle of the sun to its edge. The moon is smaller. */
  readonly sun: number;
  readonly moon: number;
}

const GAP = 2;
/** 12:30 in this face, and how high a figure is: shares of its size. All figures are equally wide, so no time is wider. The stylesheet has the second as well. */
const LONGEST = 2.6;
const HIGH = 0.727;
/** Between the time and am or pm, as a share of their size. */
const BESIDE = 0.2;
/** On both sides of the widest time, as a share of the open place. What one sees is a little more. */
const AIR = 0.06;
/** The face has more air before a 1 than behind "pm". The time stands this share of its size further left, so that it is in the middle for the eye. */
const BY_EYE = 0.04;
/** The minutes need this much below the time, and are never lower than the second. A lower row leaves them out, and nothing else. */
const MINUTES = { band: 37, least: 31 };
/** The line under a typed time ends this far below the middle: a share of the time's size, and px. It needs as much air above the minutes as the last says. */
const LINE = { under: 0.61, thick: 2, air: 4 };
/** What a finger has of Clear: its corner of the open place, and this much beside the word. */
const CLEAR = { height: 44, beside: 12 };

/** The time is as large as both the width and the height let it be. `words` is the width of the wider word of am and pm, and 0 on a 24-hour clock. */
export function rowOf(width: number, height: number, words = 0): Row {
  const open = Math.round(Math.min(0.62 * width, Math.max(620, 2 * height)));
  const inset = Math.min(24, 0.058 * open);
  const size = Math.min((words ? 0.275 : 0.34) * open, 0.74 * height);
  const word = 0.36 * size;
  const figure = words ? Math.min(size, ((1 - 2 * AIR) * open - BESIDE * word - words) / LONGEST) : size;
  const band = (height - HIGH * figure) / 2;
  const sun = 0.31 * Math.min(height, 0.8 * open);
  return { width, height, open, figure, word, inset, band, small: clamp(0.17 * band, 12, 20), minutes: band < MINUTES.band ? 0 : clamp(0.56 * band, MINUTES.least, 72), sun, moon: 0.76 * sun };
}

/** Whether the line under a typed time would run through the minutes, as it does on a wide row that isn't high. */
export const isInTheWay = ({ height, figure, minutes }: Row): boolean => minutes > 0 && height / 2 - minutes - LINE.under * figure - LINE.thick < LINE.air;

/** The room am and pm take beside the time, with what is between. */
export const besideOf = ({ word }: Row, words: number): number => (words ? BESIDE * word + words : 0);
/** How far the middle of the time is left of the middle of the open place. */
export const asideOf = (row: Row, words: number): number => (words ? besideOf(row, words) / 2 + BY_EYE * row.figure : 0);

/** Where the sun or moon stands in the open place: it comes up in the lower left, is highest in the middle and goes down on the right. */
export function skyIn({ open, height }: Row, size: number, along: number, up: number): { readonly x: number; readonly y: number } {
  const low = height + size; // just out of sight
  return { x: open * (0.1 + 0.8 * along), y: low - up * (low - size - 0.05 * height) };
}

/** What a hand has taken hold of: a time, at a place in the row. */
export interface Grip {
  readonly x: number;
  readonly time: number;
}

const DAY = 1440;
/** This near to an edge is at it. */
const EDGE = 4;
/** How far across the row a place is, from 0 to 1. */
const across = (width: number, x: number): number => clamp((x - EDGE) / (width - 2 * EDGE), 0, 1);

/**
 * The time a slide has come to at `x`. The grip keeps its time, the left edge is midnight and the right edge the end of the
 * day, and between them it runs evenly. So nothing jumps, no part of the row does nothing, and left is always earlier.
 */
export function slideAt({ width }: Row, grip: Grip, x: number): number {
  const [at, from] = [across(width, x), across(width, grip.x)];
  if (at < from) return (grip.time * at) / from;
  return at === from ? grip.time : grip.time + ((DAY - 1 - grip.time) * (at - from)) / (1 - from);
}
/** At an edge the hand lets go of where it began: from there on a place in the row always has the same time. */
export const gripAfter = ({ width }: Row, grip: Grip, x: number): Grip => (x <= EDGE ? { x: 0, time: 0 } : x >= width - EDGE ? { x: width, time: DAY - 1 } : grip);
/** Without a time there is nothing to take hold of, so the place says it. */
export const gripAt = ({ width }: Row, x: number, time: number | undefined): Grip => ({ x, time: time ?? across(width, x) * (DAY - 1) });

/** How much of the first blade has come in beside the open place: all of it while there is no time. */
const before = (place: number): number => clamp(-place, 0, 1);
/** From one blade to the next. With a time the open place stands for its hour, so there are 23, and without one 24. */
export const pitchOf = ({ width, open }: Row, place: number): number => (width - open) / (23 + before(place));

export const openAt = (row: Row, place: number): number => Math.max(0, place) * pitchOf(row, place);

/** A blade gives way as the open place comes over it, and the two it stands between share one blade's room. */
export function bladeAt(row: Row, place: number, hour: number): { readonly x: number; readonly width: number } {
  const pitch = pitchOf(row, place);
  const room = Math.min(1, Math.abs(place - hour)) * pitch;
  return { x: hour < place ? hour * pitch : (hour + before(place)) * pitch + row.open - room, width: room };
}

export function middleOf(row: Row, place: number, hour: number): number {
  if (hour === place) return openAt(row, place) + row.open / 2;
  const { x, width } = bladeAt(row, place, hour);
  return x + width / 2;
}

/**
 * Under a pointer one hour opens and its neighbours give way. `amount` goes from 0 to 1. The open place never does: on either
 * side of it the blades move between its edge and the end of the row, and less, the closer they are to where they are going.
 */
export function parted(row: Row, place: number, x: number, at: number, amount: number): number {
  const left = openAt(row, place);
  const right = left + row.open;
  if (x > left && x < right) return x;
  const away = x - at;
  const to = x <= left ? (away < 0 ? 0 : left) : away < 0 ? right : row.width;
  return x + amount * 7 * Math.sign(away) * Math.min(1, Math.abs(away) / 2) * Math.exp(-Math.abs(away) / 45) * Math.min(1, Math.abs(to - x) / 14);
}

/**
 * While a hand moves the day, the blades next to the open place open like a fan and the far ones close up: `before` and
 * `after` it, from 0 to 1. The order stays, and so do the open place and the two ends of the row.
 */
export function fanned(row: Row, place: number, x: number, before: number, after: number): number {
  const left = openAt(row, place);
  const right = left + row.open;
  const fan = (share: number, amount: number): number => share * (1 + amount * (1 - share));
  if (x < left) return left * (1 - fan(1 - x / left, before));
  return x > right ? right + (row.width - right) * fan((x - right) / (row.width - right), after) : x;
}

export interface Cells {
  readonly count: number;
  /** The minute each begins with. */
  readonly minutes: readonly number[];
  /** Up to four are all named, and of more only a few. */
  readonly names: readonly (string | undefined)[];
}

/** One for each step, as long as they can be told apart. Steps that don't make an hour have none, and an hour needs none. */
export function cellsOf(step: number): Cells {
  const steps = step < 60 && 60 % step === 0 ? 60 / step : 0;
  const count = steps > 20 ? 12 : steps;
  const every = count <= 4 ? 1 : 15 % (60 / count) ? 30 : 15;
  const minutes = Array.from({ length: count }, (_, i) => (i * 60) / count);
  return { count, minutes, names: minutes.map((minute) => (minute % every ? undefined : `:${String(minute).padStart(2, "0")}`)) };
}

/** The one a minute falls into. */
export const cellOf = ({ count }: Cells, minute: number): number => Math.floor((minute * count) / 60);

/** How near a minute's mark is to the chosen minute, from 0 to 1: the marks rise towards it. */
export function riseOf({ count }: Cells, cell: number, minute: number): number {
  const away = cell - Math.min((minute / 60) * count, count - 1);
  return Math.exp(-(away * away) / 1.6);
}

/** How far the hour runs in the open place: its last cell ends where the inside does, and half a gap belongs to each. */
export const hourWidth = ({ open, inset }: Row): number => open - 2 * inset + GAP;

export type Under =
  | { readonly on: "hour"; readonly hour: number }
  | { readonly on: "minute"; readonly minute: number; readonly cell: number }
  | { readonly on: "half"; readonly half: "am" | "pm" }
  | { readonly on: "clear" }
  | { readonly on: "figure" };

/** What there is to press in the open place besides the figure. What isn't shown is left out. */
export interface Things {
  readonly cells?: Cells | undefined;
  /** The time with am and pm stands in the middle. They begin where the figure ends: the chosen one on its line, the other above it. */
  readonly halves?: { readonly figure: number; readonly words: number; readonly below: "am" | "pm" } | undefined;
  /** The width of the word. */
  readonly clear?: number | undefined;
}

/**
 * What a point of the row belongs to. The place decides and not the element, because a phone hands a touch beside a button to
 * that button.
 */
export function under(row: Row, place: number, { x, y }: { readonly x: number; readonly y: number }, { cells, halves, clear }: Things): Under {
  const pitch = pitchOf(row, place);
  const left = openAt(row, place);
  if (x < left) return { on: "hour", hour: clamp(Math.floor(x / pitch), 0, 23) };
  if (x > left + row.open) return { on: "hour", hour: clamp(Math.floor((x - row.open) / pitch - before(place)) + 1, 0, 23) };
  const line = row.height - row.band; // what the time stands on
  if (cells?.count && row.minutes && y > row.height - Math.min(row.band - 4, Math.max(44, row.minutes))) {
    const cell = clamp(Math.floor(((x - left - row.inset + GAP / 2) / hourWidth(row)) * cells.count), 0, cells.count - 1);
    return { on: "minute", minute: cells.minutes[cell]!, cell };
  }
  if (clear && y < Math.min(CLEAR.height, Math.max(24, row.band)) && x > left + row.open - row.inset - clear - CLEAR.beside) return { on: "clear" };
  const between = line - row.word; // the two words
  if (halves && x > left + (row.open + halves.figure) / 2 - asideOf(row, halves.words) && Math.abs(y - between) < Math.max(24, 1.8 * row.word)) {
    const isAbove = y < between;
    return { on: "half", half: isAbove === (halves.below === "am") ? "pm" : "am" };
  }
  return { on: "figure" };
}
