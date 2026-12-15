import { attributes, definePiece, html, type Html } from "../../core/index.ts";
import { walk } from "./pages.ts";
import { defaults } from "./preview-card.ts";

export interface Preview {
  readonly title: string;
  readonly href: string;
  /** What the page shows, in one sentence: a screen reader says it with the link. */
  readonly text: string;
  /**
   * Where the link's line goes on the page, from its left edge to its right: "0 .9, .5 .2, 1 .7", each point across and down as
   * shares of the page. What lies under the line is a shade darker.
   */
  readonly line: string;
  /** Drawn behind that shade. */
  readonly ground?: Html;
  /** Drawn on that shade, and never above the line. */
  readonly shade?: Html;
  /** And over it all. */
  readonly page: Html;
}

export const linkMarkup = ({ title, href, text }: Preview): Html =>
  html`<a ${attributes({ class: "xpui-preview-card__link", href, "aria-description": text })}>${title}</a>`;

/** `links` holds the links in the order of the items, alone in a row or inside a sentence. */
export function previewInside(items: readonly Preview[], links: Html, stands = false): Html {
  return html`<div class="xpui-preview-card__foot" aria-hidden="true"><svg class="xpui-preview-card__drawing"><path class="xpui-preview-card__fill"/><path class="xpui-preview-card__edge"/><path class="xpui-preview-card__line"/></svg></div>
    <div class="xpui-preview-card__rail" aria-hidden="true"></div>
    ${links}
    <div class="xpui-preview-card__track" aria-hidden="true" ${stands ? "" : html`popover="manual"`}><div class="xpui-preview-card__own"><div class="xpui-preview-card__sheet">
      ${items.map(({ ground }) => html`<div class="xpui-preview-card__ground">${ground ?? ""}</div>`)}
      <svg class="xpui-preview-card__drawing"><path class="xpui-preview-card__fill"/><path class="xpui-preview-card__area"/></svg>
      <div class="xpui-preview-card__shades">${items.map(({ shade }) => html`<div class="xpui-preview-card__shade">${shade ?? ""}</div>`)}</div>
      <svg class="xpui-preview-card__drawing"><path class="xpui-preview-card__line"/></svg>
      ${items.map(({ line, page }) => html`<div class="xpui-preview-card__leaf" data-xpui-line="${line}">${page}</div>`)}
      <svg class="xpui-preview-card__drawing"><path class="xpui-preview-card__edge"/></svg>
    </div></div></div>`;
}

export const piece = definePiece({
  name: "preview-card", title: "Preview card", version: "1.0.0", linkVersion: 1,
  files: { css: "preview-card.css", module: "preview-card.ts" },
  params: [
    {
      kind: "enum", id: "side", label: "Opens", group: "Place",
      description: "Without room on this side it opens to the other.",
      drives: { option: "side" }, default: defaults.side,
      options: [{ value: "above", label: "Above" }, { value: "below", label: "Below" }],
    },
    {
      kind: "bool", id: "stands", label: "Always open", group: "Place",
      description: "The page has a room of its own above the links and covers nothing.",
      drives: { attr: "data-xpui-stands" }, default: false,
    },
  ],
  presets: [{ id: "open", title: "In its own room", values: { stands: true } }],
  markup: (root, { stands }) => html`<div ${root}>${previewInside(walk,
    html`<div class="xpui-preview-card__row">${walk.map(linkMarkup)}</div>`, stands)}</div>`,
});
