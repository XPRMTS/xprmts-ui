import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";

export interface Step {
  readonly words: string;
  readonly href: string;
}

const dots = html`<svg class="xpui-button__icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8h.01M8 8h.01M12.5 8h.01"/></svg>`;

/** From the start page to the page before this one, and then this one, which is no link. */
export const breadcrumbInside = (steps: readonly Step[], here: string): Html =>
  html`<ol class="xpui-breadcrumb__list">${steps.map(
    ({ words, href }, i) =>
      html`${
        i === 1 && steps.length > 2
          ? html`<li class="xpui-breadcrumb__step xpui-breadcrumb__more">${buttonMarkup({ label: dots, kind: "bare", size: "small", icon: "only", extra: { "aria-label": "Show the pages between" } })}</li>`
          : ""
      }<li class="${`xpui-breadcrumb__step${i > 0 && i < steps.length - 1 ? " xpui-breadcrumb__step--between" : ""}`}"><a class="xpui-breadcrumb__link" ${attributes({ href })}>${words}</a></li>`,
  )}<li class="xpui-breadcrumb__step"><span class="xpui-breadcrumb__here" aria-current="page">${here}</span></li></ol>`;

/** A breadcrumb inside another piece. */
export const breadcrumbMarkup = (steps: readonly Step[], here: string): Html => html`<nav class="xpui-breadcrumb" aria-label="Where you are">${breadcrumbInside(steps, here)}</nav>`;
