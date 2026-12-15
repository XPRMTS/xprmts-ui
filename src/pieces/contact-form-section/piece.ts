import { definePiece, html } from "../../core/index.ts";
import { letterInside } from "./markup.ts";

export const piece = definePiece({
  name: "contact-form-section",
  title: "Contact form section",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "contact-form-section.css", module: "contact-form-section.ts" },
  uses: ["button"],
  params: [],
  markup: (root) => html`<section ${root}>${letterInside({ name: "Write to us" })}</section>`,
});
