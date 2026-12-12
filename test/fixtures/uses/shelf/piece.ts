import { definePiece, html } from "../../../../src/core/index.ts";

export const piece = definePiece({
  name: "shelf",
  title: "Shelf",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "shelf.css", module: "shelf.ts" },
  uses: ["knob", "panel"],
  params: [],
  markup: (root) => html`<div ${root}><div class="xpui-panel"><button class="xpui-knob" type="button">Turn</button></div></div>`,
});
