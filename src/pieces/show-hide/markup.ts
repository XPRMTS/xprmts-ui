import { attributes, html, type Html } from "../../core/index.ts";

export interface Hidden {
  readonly title: string;
  readonly content: string | Html;
  readonly open?: boolean;
}

/** Rows that belong together. With a `name`, once on a page, only one of them is open at a time. */
export const showHideRows = (rows: readonly Hidden[], name?: string): Html =>
  html`${rows.map(
    ({ title, content, open }) =>
      html`<details class="xpui-show-hide__row" ${attributes({ ...(name && { name }), ...(open && { open: "" }) })}><summary class="xpui-show-hide__title">${title}<svg class="xpui-show-hide__chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6.2l4 4 4-4"/></svg></summary><div class="xpui-show-hide__content">${content}</div></details>`,
  )}`;
