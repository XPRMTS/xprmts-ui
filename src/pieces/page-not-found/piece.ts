import { attributes, definePiece, html, type Html } from "../../core/index.ts";
import { findPage, type Found } from "./address.ts";
import { prefix, question, signOf } from "./markup.ts";

const span = (name: string, kind: string, ...inside: (string | Html)[]) =>
  html`<span class="${prefix + name}" ${kind ? attributes({ "data-xpui-kind": kind }) : ""}>${inside}</span>`;

/** buttonMarkup writes a button. Here its two layers belong to an anchor, including without a script. */
function suggestion(found: Found): Html {
  return html`<a class="xpui-page-not-found__suggest xpui-button" ${attributes({ href: found.href, "aria-label": found.label, "data-xpui-wide": "true" })}>
    <span class="xpui-button__body"><span class="xpui-button__block xpui-cut__block"><span class="xpui-button__words"><span class="xpui-button__label">${question<Html>(found, span)}</span></span></span><span class="xpui-button__slice xpui-cut__slice" aria-hidden="true"></span></span>
  </a>`;
}

/** The address that was asked for, and the paths that exist, each starting with a slash. */
export function pageNotFoundInside(address: string, paths: readonly string[]): Html {
  const found = findPage(address, paths);
  const sign = signOf<Html>(found, span);
  return html`<div class="xpui-page-heading"><h1 class="xpui-page-heading__title"><span class="xpui-page-not-found__line">This page <span class="xpui-page-not-found__turn"><span class="xpui-page-not-found__before"><span>doesn't exist</span></span><span class="xpui-page-not-found__after" aria-hidden="true"><span>exists</span></span></span></span></h1></div>
    <div class="xpui-page-not-found__sign">
      <span class="xpui-page-not-found__read">${found.parts.join(" / ") || "/"}</span>
      <span class="xpui-page-not-found__above" aria-hidden="true">${sign.before}</span>
      <span class="xpui-page-not-found__large" ${attributes({ style: `--xpui-page-not-found-em: ${sign.em}` })} aria-hidden="true">${sign.word}</span>
      <span class="xpui-page-not-found__below" aria-hidden="true">${sign.after}</span>
    </div>
    ${suggestion(found)}`;
}

export const example = ["/", "/orders", "/orders/invoices/march", "/orders/invoices/april", "/orders/returns/march"];

export const piece = definePiece({
  name: "page-not-found", title: "Page not found", version: "1.0.0", linkVersion: 1,
  files: { css: "page-not-found.css", module: "page-not-found.ts" },
  uses: ["button", "breadcrumb", "page-heading"],
  params: [],
  markup: (root) => html`<section ${root} data-xpui-example>${pageNotFoundInside("/orders/invioces/march", example)}</section>`,
});
