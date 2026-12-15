import { definePiece, html } from "../../core/index.ts";
import { placeholderInside } from "./markup.ts";

export const piece = definePiece({
  name: "loading-placeholder",
  title: "Loading placeholder",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "loading-placeholder.css", module: "loading-placeholder.ts" },
  params: [],
  presets: [],
  markup: (root) => html`<div ${root} aria-busy="true">${placeholderInside()}</div>`,
});
