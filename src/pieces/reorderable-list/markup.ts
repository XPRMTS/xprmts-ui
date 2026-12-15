import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";

export interface Row {
  /** What a form sends for this row, and what the page is told: keep it short and different in each row. */
  readonly value: string;
  readonly title: string;
  readonly line?: string;
  /** The words of a quiet button that sends the row to the top of the list. Without them there is no button. */
  readonly top?: string;
}

/**
 * The rows of a list, each an `li` with its value in a hidden input: in a form the list sends them in the order it shows,
 * and a form that is reset puts them back. `name` is what the form calls them.
 */
export const reorderableRows = (name: string, rows: readonly Row[]): Html =>
  html`${rows.map(
    ({ value, title, line, top }) =>
      html`<li class="xpui-reorderable-list__row"><input type="hidden" ${attributes({ name, value })}><span class="xpui-reorderable-list__main"><span class="xpui-reorderable-list__title">${title}</span>${
        line ? html`<span class="xpui-reorderable-list__line">${line}</span>` : ""
      }</span>${
        top ? html`<span class="xpui-reorderable-list__end">${buttonMarkup({ label: top, kind: "quiet", size: "small", className: "xpui-reorderable-list__top", extra: { "aria-label": `${top}: ${title}` } })}</span>` : ""
      }</li>`,
  )}`;
