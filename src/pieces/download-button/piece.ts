import { definePiece, html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";
import { buttonMarkup } from "../button/markup.ts";
import { sampleSize } from "./constants.ts";
import { bytes } from "./download-button.ts";

export { sampleSize };

function download(size: string) {
  return buttonMarkup({
    className: "xpui-download-button__button",
    extra: { disabled: "" },
    label: html`<span class="xpui-download-button__faces">
      <span class="xpui-download-button__ready">Download${size ? html` <bdi class="xpui-download-button__size" dir="ltr">${size}</bdi>` : ""}</span>
      <span class="xpui-download-button__working" aria-hidden="true"><span>Stop<span class="xpui-download-button__context"> download</span></span><bdi aria-hidden="true" class="xpui-download-button__count" dir="ltr">0 B</bdi></span>
      <span class="xpui-download-button__done" aria-hidden="true">Open</span>
      <span class="xpui-download-button__failed" aria-hidden="true">Try again</span>
    </span>`,
  });
}

export const piece = definePiece({
  name: "download-button",
  title: "Download button",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "download-button.css", module: "download-button.ts" },
  uses: ["button"],
  params: [{
    kind: "bool",
    id: "known",
    label: "Size known",
    group: "State",
    description: "Show the file size and fill the button as the bytes arrive.",
    drives: { attr: "data-xpui-known" },
    default: true,
  }],
  markup: (root, { known }) => html`<span ${root}>${download(known ? bytes(sampleSize) : "")}
    <span class="xpui-download-button__below" aria-hidden="true"><span><span class="xpui-download-button__line">${needsAttention()}<span class="xpui-download-button__error"></span></span></span></span>
    <span class="xpui-download-button__said" role="status" aria-atomic="true"></span>
  </span>`,
});
