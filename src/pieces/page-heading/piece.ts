import { definePiece, html } from "../../core/index.ts";
import { headingInside } from "./markup.ts";

export const piece = definePiece({
  name: "page-heading",
  title: "Page heading",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "page-heading.css", module: "page-heading.ts" },
  uses: ["button", "breadcrumb"],
  params: [
    {
      kind: "bool",
      id: "steps",
      label: "Breadcrumb",
      group: "Shape",
      description: "Shows the way to this page above the title.",
      drives: { attr: "data-xpui-steps" },
      default: true,
    },
    {
      kind: "enum",
      id: "buttons",
      label: "Buttons",
      group: "Shape",
      description: "What there is to do on this page.",
      drives: { attr: "data-xpui-buttons" },
      default: "two",
      options: [
        { value: "none", label: "None" },
        { value: "one", label: "One" },
        { value: "two", label: "Two" },
      ],
    },
  ],
  presets: [{ id: "plain", title: "Only words", values: { steps: false, buttons: "none" } }],
  markup: (root, { steps, buttons }) =>
    html`<div ${root}>${headingInside({
      title: "Contracts",
      sentence: "Everything you have signed, with the newest one first.",
      buttons: ["New contract", "Export"].slice(0, { none: 0, one: 1, two: 2 }[buttons as "none" | "one" | "two"]),
      ...(steps && { steps: [{ words: "Start", href: "#start" }, { words: "Documents", href: "#documents" }] }),
    })}</div>`,
});
