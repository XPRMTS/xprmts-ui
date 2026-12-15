import { html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";

export interface CoverWords {
  /** Written on the cover. */
  readonly kicker?: string;
  readonly title?: string;
  /** What is beneath it. */
  readonly content?: Html;
  /** A custom label stays the same in both positions. */
  readonly label?: string;
  /** The content's id, for `aria-controls`. Two copies may have the same one: the script tells them apart. */
  readonly id?: string;
  /** The button starts as it is sent: `true` is a cover that is off already. */
  readonly open?: boolean;
}

const arrow = html`<svg class="xpui-button__icon xpui-sliding-cover__arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8h11M9.5 4l4 4-4 4"/></svg>`;

// A relief print drawn as contours. The sleeve carries the same lines before the ink spreads.
const contours = (proof: boolean) => html`<svg class="xpui-sliding-cover__print" viewBox="${proof ? "0 0 480 240" : "240 0 230 240"}" preserveAspectRatio="${proof ? "xMidYMid slice" : "xMidYMid meet"}" aria-hidden="true" fill="none" stroke="currentColor">
  ${Array.from({ length: proof ? 34 : 24 }, (_, i) => {
    const y = i * (proof ? 6 : 8);
    return proof
      ? html`<path stroke-width="3" d="M-5 ${65+y} Q90 ${y-80} 190 ${y+33} T365 ${y+21} T490 ${y-23}"/>`
      : html`<ellipse cx="355" cy="120" rx="89" ry="42" transform="rotate(${i*7.5} 355 120)"/>`;
  })}
</svg>`;

const sample = html`${contours(true)}
  <div class="xpui-sliding-cover__note"><p class="xpui-sliding-cover__kicker">Night tide · 14 / 24</p>
    <p class="xpui-sliding-cover__text">Two inks on cotton paper</p></div>`;

/** The print, the sleeve and the button that moves it. */
export const coverInside = ({ kicker = "Print series / 014", title = "Night tide", content = sample, label, id = "sliding-cover-content", open = false }: CoverWords = {}): Html =>
  html`<div class="xpui-sliding-cover__stage">
    <div class="xpui-sliding-cover__content" id="${id}">${content}</div>
    <div class="xpui-sliding-cover__plate">${contours(false)}<p class="xpui-sliding-cover__kicker">${kicker}</p><p class="xpui-sliding-cover__title">${title}</p></div>
  </div>
  ${buttonMarkup({ kind: "quiet", slice: "none", className: "xpui-sliding-cover__button",
    label: html`${label ?? html`<span class="xpui-sliding-cover__show">Reveal print</span><span class="xpui-sliding-cover__hide">Slide back</span>`}${arrow}`,
    extra: { "aria-expanded": String(open), "aria-controls": id } })}`;
