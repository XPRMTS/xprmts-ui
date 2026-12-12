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
  /** The width of the corner in it that is am's and pm's. */
  readonly corner: number;
}

const GAP = 3;
/** Inside the open place, to every side. The stylesheet has the same. */
export const INSET = 13;
/** The lowest part of the open place is the minutes', all of it: as high as a finger needs. */
const LOW = 44;
/** am and pm: their corner of the open place, at least as wide as a finger needs, its first line, and the room between them and the minutes. */
const HALVES = { width: 46, height: 61, first: 27, above: 7 };

/** `words` is the width of the wider word of am and pm. */
export const rowOf = (width: number, height: number, words = 0): Row => ({
  width,
  height,
  open: Math.round(clamp(0.18 * width + 68, 119, 164)), // at 119 a quarter is 24px wide
  corner: Math.max(HALVES.width, words + INSET),
});

/** How much of the first blade has come in beside the open place: all of it while there is no time. */
const before = (place: number): number => clamp(-place, 0, 1);
/** From one blade to the next. With a time the open place stands for its hour, so there are 23, and without one 24. */
export const pitchOf = ({ width, open }: Row, place: number): number => (width - open) / (23 + before(place));

export const openAt = (row: Row, place: number): number => Math.max(0, place) * pitchOf(row, place);

/** A blade gives way as the open place comes over it, and the two it stands between share one blade's room. */
export function bladeAt(row: Row, place: number, hour: number): { readonly x: number; readonly width: number } {
  const pitch = pitchOf(row, place);
  const room = Math.min(1, Math.abs(place - hour)) * pitch;
  return { x: hour < place ? hour * pitch : (hour + before(place)) * pitch + row.open - room + GAP, width: Math.max(0, room - GAP) };
}

/** The name of an hour under the row begins where its blade does, or where the open place does that has taken it in. */
export function markAt(row: Row, place: number, hour: number): number {
  const pitch = pitchOf(row, place);
  if (hour <= place) return hour * pitch;
  const beside = (hour + before(place) - 1) * pitch + row.open + GAP;
  return beside + (hour * pitch - beside) * clamp(place - hour + 1, 0, 1);
}

export function middleOf(row: Row, place: number, hour: number): number {
  if (hour === place) return openAt(row, place) + row.open / 2;
  const { x, width } = bladeAt(row, place, hour);
  return x + width / 2;
}

/** Under a thumb one hour opens and its neighbours give way. `amount` goes from 0 to 1. */
export function parted({ width }: Row, x: number, at: number, amount: number): number {
  const away = Math.abs(x - at);
  return clamp(x + amount * 9 * Math.sign(x - at) * Math.min(1, away / 4) * Math.exp(-away / 45), 0, width);
}

export interface Cells {
  readonly count: number;
  /** Up to four have their names in them. With more, each is a mark, and a few are named below. */
  readonly isNamed: boolean;
  /** The minute each begins with. */
  readonly minutes: readonly number[];
  readonly names: readonly (string | undefined)[];
}

/** One for each step, as long as they can be told apart. Steps that don't make an hour have none, and an hour needs none. */
export function cellsOf(step: number): Cells {
  const steps = step < 60 && 60 % step === 0 ? 60 / step : 0;
  const count = steps > 20 ? 12 : steps;
  const isNamed = count <= 4;
  const every = isNamed ? 1 : 15 % (60 / count) ? 30 : 15;
  const minutes = Array.from({ length: count }, (_, i) => (i * 60) / count);
  return { count, isNamed, minutes, names: minutes.map((minute) => (minute % every ? undefined : `:${String(minute).padStart(2, "0")}`)) };
}

/** How far the hour runs in the open place: its last cell ends where the inside does, and half a gap belongs to each. */
export const hourWidth = ({ open }: Row): number => open - 2 * INSET + GAP;

/** Where the chosen minute is cut out, from the left and from the right. */
export function cutAt(row: Row, { count }: Cells, minute: number): { readonly left: number; readonly right: number } {
  const all = hourWidth(row);
  const left = Math.min(minute / 60, 1 - 1 / count) * all;
  return { left, right: Math.max(0, all - left - all / count) };
}

export type Under =
  | { readonly on: "hour"; readonly hour: number }
  | { readonly on: "minute"; readonly minute: number; readonly cell: number }
  | { readonly on: "half"; readonly half: "am" | "pm" }
  | { readonly on: "figure" };

/**
 * What a point of the row belongs to. The place decides and not the element, because a phone hands a touch beside a button to
 * that button. `cells` is left out while no minutes are shown, and `hasHalves` is off where am and pm are not.
 */
export function under(row: Row, place: number, { x, y }: { readonly x: number; readonly y: number }, cells: Cells | undefined, hasHalves: boolean): Under {
  const pitch = pitchOf(row, place);
  const left = openAt(row, place);
  if (x < left) return { on: "hour", hour: clamp(Math.floor(x / pitch), 0, 23) };
  if (x > left + row.open) return { on: "hour", hour: clamp(Math.floor((x - row.open) / pitch - before(place)) + 1, 0, 23) };
  if (cells?.count && y > row.height - LOW) {
    const cell = clamp(Math.floor(((x - left - INSET + GAP / 2) / hourWidth(row)) * cells.count), 0, cells.count - 1);
    return { on: "minute", minute: cells.minutes[cell]!, cell };
  }
  const halves = Math.min(HALVES.height, row.height - LOW - HALVES.above);
  if (hasHalves && x > left + row.open - row.corner && y <= halves) return { on: "half", half: y < HALVES.first ? "am" : "pm" };
  return { on: "figure" };
}
