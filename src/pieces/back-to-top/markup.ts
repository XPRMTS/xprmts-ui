import { html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";

export interface BackWords {
  readonly label?: string;
  /** The id the page's top has: where the plain link goes, and where the focus lands. */
  readonly target?: string;
}

const up = html`<svg class="xpui-button__icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3M4 7l4-4 4 4"/></svg>`;

/** A plain link for a page with no script. The script puts the button in its place, with the share of the page read. */
export const backInside = ({ label = "Back to top", target = "top" }: BackWords = {}): Html =>
  html`<a class="xpui-back-to-top__link" href="#${target}">${label}</a>${buttonMarkup({
    kind: "quiet",
    size: "small",
    slice: "none",
    className: "xpui-back-to-top__button",
    label: html`${up}${label}<span class="xpui-back-to-top__share" aria-hidden="true"></span>`,
  })}`;
