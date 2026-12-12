import type { Point } from "./touch.ts";

export interface Spot {
  /** From the left and the top edge of the element, also where it is written from the right: there the way from its start is `width - x`. */
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Where a point of the screen is in an element, and how large the element is, in the element's own pixels: the ones its
 * stylesheet counts in. A page can scale or zoom what is around a piece, and an event and `getBoundingClientRect` know only
 * pixels of the screen. How far something moved is the difference of two of these. A turned element is not worked out.
 */
export function pointIn(element: HTMLElement, { clientX, clientY }: Point): Spot {
  const box = element.getBoundingClientRect();
  const across = ownPixels(element.offsetWidth, box.width);
  const down = ownPixels(element.offsetHeight, box.height);
  return { x: (clientX - box.left) * across, y: (clientY - box.top) * down, width: box.width * across, height: box.height * down };
}

/** `offset` is rounded to whole pixels, so less than one between the two is no scale. Without a size there is nothing to tell. */
const ownPixels = (offset: number, seen: number): number => (offset > 0 && seen > 0 && Math.abs(offset - seen) >= 1 ? offset / seen : 1);
