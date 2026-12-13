import { definePiece, html } from "../../core/index.ts";
import { long } from "../navigation-menu/example.ts";
import { headerInside } from "./markup.ts";

export const piece = definePiece({
  name: "site-header",
  title: "Header and phone menu",
  version: "2.0.0",
  linkVersion: 1,
  files: { css: "site-header.css", module: "site-header.ts" },
  uses: ["button", "navigation-menu"],
  params: [],
  markup: (root) => html`<header ${root}>${headerInside({ name: "Your name", home: "#home", button: "Book a lane", entries: long })}</header>`,
});
