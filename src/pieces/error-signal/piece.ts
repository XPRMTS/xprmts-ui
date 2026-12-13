import { definePiece, html } from "../../core/index.ts";
import { errorSignalInside } from "./markup.ts";

export const piece = definePiece({
  name: "error-signal",
  title: "Error signal",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "error-signal.css", module: "error-signal.ts" },
  uses: ["button", "form-field"],
  params: [],
  markup: (root) => html`<form ${root} method="post" aria-label="Check your details">${errorSignalInside()}</form>`,
});
