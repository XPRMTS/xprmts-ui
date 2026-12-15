import { definePiece, html } from "../../core/index.ts";
import { showHideRows } from "./markup.ts";

export const piece = definePiece({
  name: "show-hide",
  title: "Show and hide",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "show-hide.css", module: "show-hide.ts" },
  params: [
    {
      kind: "enum",
      id: "open",
      label: "Open",
      group: "State",
      description: "Whether opening one row closes the others.",
      drives: { attr: "data-xpui-open" },
      default: "one",
      options: [
        { value: "one", label: "One at a time" },
        { value: "any", label: "As many as you like" },
      ],
    },
  ],
  presets: [{ id: "any", title: "Many open", values: { open: "any" } }],
  markup: (root, { open }) =>
    html`<div ${root}>${showHideRows(
      [
        { title: "Can I change my order?", content: "Yes, until it is packed. Open the order, change it and save.", open: true },
        { title: "Where do I find my contract?", content: "Under Contracts, as a file you can keep. The newest one stands first." },
        { title: "How do I reach you?", content: "Write to us from the help pages. We answer during opening hours." },
      ],
      open === "one" ? "xpui-show-hide" : undefined,
    )}</div>`,
});
