import { definePiece, html } from "../../core/index.ts";
import { breadcrumbInside } from "./markup.ts";

export const piece = definePiece({
  name: "breadcrumb",
  title: "Breadcrumb",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "breadcrumb.css", module: "breadcrumb.ts" },
  uses: ["button"],
  params: [],
  markup: (root) =>
    html`<nav ${root} aria-label="Where you are">${breadcrumbInside(
      [
        { words: "Start", href: "#start" },
        { words: "Help pages", href: "#help" },
        { words: "Orders", href: "#orders" },
        { words: "Delivery", href: "#delivery" },
      ],
      "Opening hours",
    )}</nav>`,
});
