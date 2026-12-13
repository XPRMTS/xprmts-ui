import { definePiece, html } from "../../core/index.ts";
import { footerInside } from "./markup.ts";

export const piece = definePiece({
  name: "site-footer",
  title: "Footer",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "site-footer.css", module: "site-footer.ts" },
  params: [],
  markup: (root) =>
    html`<footer ${root}>${footerInside({
      name: "Your name",
      groups: [
        { title: "Work with us", links: [{ words: "Overview", href: "#overview" }, { words: "Contracts", href: "#contracts" }] },
        { title: "Help", links: [{ words: "Help pages", href: "#help" }, { words: "Opening hours", href: "#hours" }, { words: "Write to us", href: "#write" }] },
        { title: "Legal", links: [{ words: "Privacy", href: "#privacy" }, { words: "Terms", href: "#terms" }] },
      ],
      last: "All times are local times.",
    })}</footer>`,
});
