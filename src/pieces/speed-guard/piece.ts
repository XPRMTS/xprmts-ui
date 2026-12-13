import { definePiece, html } from "../../core/index.ts";
import { levels } from "./markup.ts";

export const piece = definePiece({
  name: "speed-guard",
  title: "Speed guard",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "speed-guard.css", module: "speed-guard.ts" },
  params: [],
  markup: (root) => html`<ol ${root} aria-label="Speed">${levels()}</ol>`,
});
