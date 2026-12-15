import { attributes, html, type Html } from "../../core/index.ts";

export interface Subject {
  readonly words: string;
  readonly href: string;
  /** The one the page is on: it holds the marks while nobody points at or focuses another. */
  readonly current?: boolean;
}

/** The start page's own example: three links in a row, the first one chosen. */
export const subjects: readonly Subject[] = [
  { words: "Pieces", href: "#pieces", current: true },
  { words: "Looks", href: "#looks" },
  { words: "Notes", href: "#notes" },
];

/**
 * A region of links the marks can stand on. The links are the page's own: only their example look is the piece's, in the
 * stylesheet. `root` is the opening tag's attributes from `definePiece`.
 */
export const viewfinderMarkup = (root: Html, label: string, list: readonly Subject[] = subjects): Html =>
  html`<nav ${root} aria-label="${label}">
  ${list.map(({ words, href, current }) => html`<a class="xpui-viewfinder-frame__link" ${attributes({ href, ...(current && { "aria-current": "page" }) })}>${words}</a>\n  `)}
</nav>`;
