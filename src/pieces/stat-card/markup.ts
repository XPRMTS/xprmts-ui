import { html, type Html } from "../../core/index.ts";
import { rollingMarkup } from "../rolling-number/markup.ts";
import { lengthsOf } from "./lengths.ts";

export type Trend = "up" | "down" | "level";

export interface Stat {
  /** What is counted: "Visits". */
  readonly name: string;
  readonly number: string;
  /** How it changed, in words: "12% more than last week". */
  readonly change: string;
  readonly trend?: Trend;
  /** The value before, with its date: it stands beside the number when the card is pointed at, and a bar for each says how they compare. */
  readonly earlier: { readonly number: string; readonly date: string };
  /** What the card's own button is called for a screen reader: "Compare with last week". */
  readonly compare: string;
}

const arrow = html`<svg class="xpui-stat-card__arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8h10.5M9 4l4 4-4 4"/></svg>`;

/** One row each for the name, the number with the earlier value, and the change; under them two bars of true length. The button lies over all of it. */
export const statInside = ({ name, number, change, trend = "level", earlier, compare }: Stat): Html => {
  const length = lengthsOf(number, earlier.number);
  return html`<p class="xpui-stat-card__row"><span class="xpui-stat-card__name">${name}</span></p><div class="xpui-stat-card__row xpui-stat-card__figures"><span class="xpui-stat-card__number">${rollingMarkup(number)}</span><span class="xpui-stat-card__earlier"><span class="xpui-stat-card__earlier-in"><span class="xpui-stat-card__said">Earlier: </span><span class="xpui-stat-card__earlier-number">${earlier.number}</span><span class="xpui-stat-card__earlier-date">${earlier.date}</span></span></span></div><p class="xpui-stat-card__row"><span class="xpui-stat-card__change" data-xpui-trend="${trend}">${arrow}<span class="xpui-stat-card__words">${change}</span></span></p><span class="xpui-stat-card__bars" aria-hidden="true" style="--xpui-stat-card-now: ${length.now}; --xpui-stat-card-was: ${length.was}"><span class="xpui-stat-card__bar xpui-stat-card__bar--now"></span><span class="xpui-stat-card__bar xpui-stat-card__bar--was"></span></span><button class="xpui-stat-card__press" type="button" aria-pressed="false" aria-label="${compare}"></button>`;
};
