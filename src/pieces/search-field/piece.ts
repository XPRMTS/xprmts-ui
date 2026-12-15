import { definePiece, html } from "../../core/index.ts";
import { searchInside } from "./markup.ts";

export const piece = definePiece({
  name: "search-field",
  title: "Search field",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "search-field.css", module: "search-field.ts" },
  uses: ["button", "form-field", "text-input"],
  params: [],
  markup: (root) => html`<form ${root} role="search" aria-label="Search" method="get">${searchInside({ id: "xpui-search-field-input" })}</form>`,
});
