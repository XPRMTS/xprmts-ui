import { html, type Html } from "../../core/index.ts";

/** What a missing thing looks like: a value in a row, a whole line, or a picture. */
export type Shape = "value" | "line" | "picture";

export interface HoleMarkup {
  /** How wide the real value usually is, in px: the shape is never narrower, so the value comes in without moving anything. */
  readonly width?: number;
  readonly shape?: Shape;
  /** Its place in the row of shapes: they breathe one after another. */
  readonly index?: number;
}

/** The shape of one missing thing, and the place where the real one will stand. */
export const holeMarkup = ({ width = 80, shape = "value", index = 0 }: HoleMarkup = {}): Html =>
  html`<span class="xpui-loading-placeholder__hole" data-xpui-shape="${shape}" style="--xpui-loading-placeholder-w: ${width}px; --xpui-loading-placeholder-i: ${index}"><span class="xpui-loading-placeholder__bone" aria-hidden="true"></span><span class="xpui-loading-placeholder__got"></span></span>`;

export interface Fact {
  /** What is already known. It stands there from the first moment. */
  readonly name: string;
  readonly width: number;
}

export const FACTS: readonly Fact[] = [
  { name: "Size", width: 58 },
  { name: "Changed", width: 104 },
  { name: "Who can open it", width: 92 },
];

/** The inside of the piece: what is known, and a shape for each value that is not here yet. One "Loading" for a screen reader, not one for each. */
export const placeholderInside = (facts: readonly Fact[] = FACTS): Html =>
  html`${facts.map(({ name, width }, index) => html`<div class="xpui-loading-placeholder__row"><b>${name}</b>${holeMarkup({ width, index })}</div>`)}<span class="xpui-loading-placeholder__said" role="status">Loading</span>`;
