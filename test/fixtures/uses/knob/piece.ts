import { definePiece, html } from "../../../../src/core/index.ts";

export const piece = definePiece({
  name: "knob",
  title: "Knob",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "knob.css", module: "knob.ts" },
  params: [],
  markup: (root) => html`<button ${root} type="button">Turn</button>`,
});
