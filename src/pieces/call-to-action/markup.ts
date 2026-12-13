import { html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";

export interface CallToActionMarkup {
  /** The one sentence. Leave it out and the button stands alone in the band. */
  readonly sentence?: string;
  /** What the button does, in its own words: "Start a draft", never "Submit". Leave it out and the band holds only the sentence. */
  readonly label?: string;
  /** A heading of that level in place of a paragraph, where the band begins a part of the page. */
  readonly level?: 2 | 3 | 4;
}

/** What stands inside the band: the lit strip and the two bars, only for the eye, then the sentence and our main button. */
export const callToActionInside = ({ sentence, label, level }: CallToActionMarkup): Html =>
  html`<span class="xpui-call-to-action__strip" aria-hidden="true"></span><span class="xpui-call-to-action__bar" data-xpui-at="top" data-xpui-ground="dark" aria-hidden="true"></span><span class="xpui-call-to-action__bar" data-xpui-at="bottom" data-xpui-ground="dark" aria-hidden="true"></span><div class="xpui-call-to-action__set">${
    sentence === undefined
      ? ""
      : level === undefined
        ? html`<p class="xpui-call-to-action__line xpui-display xpui-display-title">${sentence}</p>`
        : html`<h${level} class="xpui-call-to-action__line xpui-display xpui-display-title">${sentence}</h${level}>`
  }${label === undefined ? "" : buttonMarkup({ label, className: "xpui-call-to-action__button" })}</div>`;
