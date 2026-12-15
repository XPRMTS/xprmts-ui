import { FOOT, HEAD, put } from "../../behaviours/chart-base/stage.ts";

/** What is read, as it stands at this moment. */
export interface Place {
  readonly text: string;
  /** The middle of its bar, from the start. */
  readonly middle: number;
  /** How long its bar is drawn by now. */
  readonly long: number;
}

/** The row that the number stands in. It is asked on every draw. */
export interface Row {
  readonly width: number;
  readonly height: number;
  /** The room that the number takes. */
  readonly longest: number;
  readonly size: number;
  /** Every bar there is has room for its number at its foot. */
  readonly isInside: boolean;
  place(): Place | null;
}

export const LINE = 1.25;
/** From the zero line to a number in its bar, and from the top line to one above the drawing. */
export const INSIDE = 6;
const ABOVE = HEAD - 25;

/** How long a bar has to be, for a number of this size at its foot. */
export const roomFor = (size: number): number => INSIDE + size * LINE + 2;

export interface NumberOfBar {
  /** Draws it where it belongs. `isFinger`: from now on a finger reads, and would lie on the foot of the bars. */
  draw(isFinger?: boolean): void;
}

/**
 * The one number. It stands in the middle of the bar that is read and nowhere else, whatever the hand does there, and at the same
 * height for every bar of the chart: at their feet, next to the names, or, where one of them is too narrow or too short for it, in
 * the row above the drawing. So it crosses no edge and no line, and along the bars it only ever goes sideways.
 */
export function createNumber(number: HTMLElement, row: Row): NumberOfBar {
  let isOverFinger = false;
  return {
    draw(isFinger = isOverFinger) {
      isOverFinger = isFinger;
      const place = row.place();
      if (!place) return;
      const isIn = row.isInside && !isFinger;
      const half = row.longest / 2;
      const middle = Math.max(half, Math.min(row.width - half, place.middle));
      number.classList.toggle("xpui-is-in", isIn);
      // its bar is still growing: the edge runs through no figure
      number.classList.toggle("xpui-is-out", isIn && place.long < roomFor(row.size) - 2);
      if (number.textContent !== place.text) number.textContent = place.text;
      put(number, "--xpui-bar-chart-left", middle - half);
      put(number, "--xpui-bar-chart-y", FOOT + (isIn ? INSIDE : row.height + ABOVE));
    },
  };
}
