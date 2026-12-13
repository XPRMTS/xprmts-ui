import { definePiece, html } from "../../core/index.ts";
import { toolbarInside } from "./markup.ts";

export const piece = definePiece({
  name: "filter-toolbar",
  title: "Filter toolbar",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "filter-toolbar.css", module: "filter-toolbar.ts" },
  uses: ["button", "form-field", "select"],
  params: [],
  presets: [],
  markup: (root) => html`<div ${root}>${toolbarInside()}</div>`,
});
