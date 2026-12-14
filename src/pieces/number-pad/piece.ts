import { definePiece, html } from "../../core/index.ts";
import { numberPadInside } from "./markup.ts";

export const piece = definePiece({
  name: "number-pad", title: "Quantity keypad", version: "1.0.0", linkVersion: 1,
  files: { css: "number-pad.css", module: "number-pad.ts" },
  uses: ["button", "key-cap", "form-field"],
  params: [],
  markup: (root) => html`<div ${root}>${numberPadInside()}</div>`,
});
