import { definePiece, html } from "../../core/index.ts";
import { beforeAfterInside } from "./markup.ts";

export const piece = definePiece({
  name: "before-after",
  title: "Before and after",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "before-after.css", module: "before-after.ts" },
  uses: ["button", "switch"],
  params: [],
  presets: [],
  markup: (root) => html`<div ${root}>${beforeAfterInside()}</div>`,
});
