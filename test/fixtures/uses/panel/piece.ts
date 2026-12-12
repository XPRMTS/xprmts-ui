import { definePiece, html } from "../../../../src/core/index.ts";

export const piece = definePiece({
  name: "panel",
  title: "Panel",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "panel.css", module: "panel.ts" },
  uses: ["knob"],
  params: [],
  markup: (root) => html`<div ${root}><button class="xpui-knob" type="button">Turn</button></div>`,
});
