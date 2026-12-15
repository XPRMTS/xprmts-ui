import { html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";

/** A plate in one of the library's own colors, standing in for a picture. */
export interface Plate {
  readonly title: string;
  readonly tone: "block" | "accent" | "plain" | "paper";
}

export interface GesturesMarkup {
  readonly plates: readonly Plate[];
  /** The sheet: its heading and its words. */
  readonly about: { readonly title: string; readonly words: string };
}

/** The button's own arrow, turned for a page written from the right. */
const arrow = (path: string): Html => html`<svg class="xpui-button__icon xpui-touch-gestures__arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="${path}"/></svg>`;

/** The stage with its plates and its sheet, and the line under it: the count, Previous and Next, and the button that brings the sheet. */
export const gesturesInside = ({ plates, about }: GesturesMarkup): Html =>
  html`<div class="xpui-touch-gestures__stage" tabindex="0" role="group" aria-roledescription="picture stack" aria-label="Pictures"><div class="xpui-touch-gestures__stack">${plates.map(
    ({ title, tone }, i) =>
      html`<div class="xpui-touch-gestures__plate" role="group" aria-label="${title}" data-xpui-tone="${tone}" style="--xpui-touch-gestures-i: ${i}"><span class="xpui-touch-gestures__title">${title}</span></div>`,
  )}</div><div class="xpui-touch-gestures__sheet-frame"><section class="xpui-touch-gestures__sheet" id="xpui-touch-gestures-sheet" aria-label="${about.title}" hidden><h3 class="xpui-touch-gestures__heading">${about.title}</h3><p class="xpui-touch-gestures__words">${about.words}</p></section></div></div><div class="xpui-touch-gestures__rail" role="group" aria-label="Choose a picture" style="--xpui-touch-gestures-total: ${plates.length}">${plates.map(
    ({ title }, i) => html`<button type="button" class="xpui-touch-gestures__jump" aria-label="Show picture ${i + 1}" title="${title}"></button>`,
  )}</div><div class="xpui-touch-gestures__foot"><p class="xpui-touch-gestures__count"><span class="xpui-touch-gestures__now">1</span> of ${String(plates.length)}</p>${buttonMarkup({
    kind: "quiet",
    size: "small",
    icon: "only",
    className: "xpui-touch-gestures__back",
    label: arrow("M13 8H3M7 4L3 8l4 4"),
    extra: { "aria-label": "Previous picture", disabled: "" },
  })}${buttonMarkup({
    kind: "quiet",
    size: "small",
    icon: "only",
    className: "xpui-touch-gestures__next",
    label: arrow("M3 8h10M9 4l4 4-4 4"),
    extra: { "aria-label": "Next picture" },
  })}${buttonMarkup({
    kind: "quiet",
    size: "small",
    className: "xpui-touch-gestures__about",
    label: "About",
    extra: { "aria-expanded": "false" },
  })}</div>`;
