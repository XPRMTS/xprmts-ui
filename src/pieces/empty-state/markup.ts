import { html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { listRows } from "../list-row/markup.ts";

export interface Empty {
  readonly title: string;
  readonly sentence: string;
  /** What the one button does, in its own words: "Write a note". */
  readonly button: string;
  /** The row that stands in the list once the button was pressed. */
  readonly entry: { readonly title: string; readonly line: string; readonly time: string };
  /** What a screen reader hears when the row was added. */
  readonly added: string;
  /** The example's own button, which brings the empty state back. Leave it out where the page does that. */
  readonly restart?: string;
  readonly level?: 1 | 2 | 3;
}

/** How wide each of the three plain rows draws its words, in %. The fourth, in the accent, takes the last place. */
const WORDS = [
  [62, 38],
  [48, 30],
  [70, 44],
  [56, 36],
] as const;

const row = (at: number): Html =>
  html`<span class="xpui-empty-state__row" style="--xpui-empty-state-title: ${WORDS[at]![0]}; --xpui-empty-state-line: ${WORDS[at]![1]}"><span class="xpui-empty-state__words"><span class="xpui-empty-state__bar xpui-empty-state__bar--title"></span><span class="xpui-empty-state__bar xpui-empty-state__bar--line"></span></span><span class="xpui-empty-state__bar xpui-empty-state__bar--end"></span></span>`;

export const emptyInside = ({ title, sentence, button, entry, added, restart, level = 2 }: Empty): Html =>
  html`<div class="xpui-empty-state__stage"><div class="xpui-empty-state__empty"><div class="xpui-empty-state__rows" aria-hidden="true"><span class="xpui-empty-state__panel">${row(0)}<span class="xpui-empty-state__slot"><span class="xpui-empty-state__room">${row(3)}</span></span>${row(1)}${row(2)}</span></div><h${level} class="xpui-empty-state__title">${title}</h${level}><p class="xpui-empty-state__sentence">${sentence}</p>${buttonMarkup({ label: button, className: "xpui-empty-state__button" })}</div><div class="xpui-empty-state__filled"><ul class="xpui-list-row xpui-empty-state__list">${listRows([{ title: entry.title, line: entry.line, end: entry.time}])}</ul>${
    restart ? buttonMarkup({ label: restart, kind: "quiet", size: "small", slice: "none", className: "xpui-empty-state__restart" }) : ""
  }</div></div><span class="xpui-empty-state__said" role="status" data-xpui-says="${added}"></span>`;
