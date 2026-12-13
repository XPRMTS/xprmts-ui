import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { countWords, shareOf } from "./load-more.ts";

export interface MoreRow {
  readonly title: string;
  readonly line?: string;
}

export interface MoreWords {
  /** What is there from the start. */
  readonly rows: readonly MoreRow[];
  /** How many there are all in all. */
  readonly total: number;
  /** Where the next ones are, without a script: a page of its own. */
  readonly href?: string;
  readonly label?: string;
}

/** The rows of the list, each an `li`. A page that fetches more writes them in the same way. */
export const moreRows = (rows: readonly MoreRow[]): Html =>
  html`${rows.map(({ title, line }) => html`<li class="xpui-load-more__row"><span class="xpui-load-more__title">${title}</span>${line ? html`<span class="xpui-load-more__line">${line}</span>` : ""}</li>`)}`;

/**
 * The inside of the piece. Without a script the way on is a link to the next page. The script swaps it for the button, which is
 * hidden until then, and the button rests once everything is shown.
 */
export function loadMoreInside({ rows, total, href = "?page=2", label = "Load more" }: MoreWords): Html {
  const isAll = rows.length >= total;
  return html`<ul class="xpui-load-more__list">${moreRows(rows)}</ul><div class="xpui-load-more__foot"><p class="xpui-load-more__count" role="status">${countWords(rows.length, Math.max(total, rows.length))}</p>${
    isAll ? "" : html`<a class="xpui-load-more__next" ${attributes({ href, rel: "next" })}>${label}</a>`
  }${buttonMarkup({
    kind: "quiet",
    slice: "none",
    state: isAll ? "resting" : "ready",
    className: "xpui-load-more__button",
    label,
    working: "Loading",
    failed: "Try again",
    resting: "That is all",
    extra: { hidden: "" },
  })}<span class="xpui-load-more__meter" style="--xpui-load-more-share: ${shareOf(rows.length, Math.max(total, rows.length))}" aria-hidden="true"></span></div>`;
}
