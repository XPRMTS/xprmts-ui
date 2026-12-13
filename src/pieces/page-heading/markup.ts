import { html, type Html } from "../../core/index.ts";
import { breadcrumbMarkup, type Step } from "../breadcrumb/markup.ts";
import { buttonMarkup } from "../button/markup.ts";

export interface HeadingMarkup {
  readonly title: string;
  readonly sentence?: string;
  /** Up to two things to do. The first is the main one. */
  readonly buttons?: readonly string[];
  /** The way here, from the start page on. */
  readonly steps?: readonly Step[];
  readonly level?: 1 | 2 | 3;
}

export const headingInside = ({ title, sentence, buttons = [], steps, level = 1 }: HeadingMarkup): Html =>
  html`${steps ? breadcrumbMarkup(steps, title) : ""}<div class="xpui-page-heading__row"><div class="xpui-page-heading__words"><h${level} class="xpui-page-heading__title">${title}</h${level}>${
    sentence ? html`<p class="xpui-page-heading__sentence">${sentence}</p>` : ""
  }</div>${buttons.length > 0 ? html`<div class="xpui-page-heading__buttons">${buttons.map((label, i) => buttonMarkup({ label, kind: i === 0 ? "main" : "quiet" }))}</div>` : ""}</div>`;
