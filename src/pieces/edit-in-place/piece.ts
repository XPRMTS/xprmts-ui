import { definePiece, html } from "../../core/index.ts";
import { editInPlaceInside } from "./markup.ts";

export const piece = definePiece({
  name: "edit-in-place",
  title: "Edit in place",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "edit-in-place.css", module: "edit-in-place.ts" },
  uses: [],
  params: [
    {
      kind: "enum",
      id: "kind",
      label: "Words",
      group: "Content",
      description: "A heading, or small text. The words stay exactly as they are when the field opens.",
      drives: { attr: "data-xpui-kind" },
      default: "heading",
      options: [
        { value: "heading", label: "A heading" },
        { value: "text", label: "Small text" },
      ],
    },
  ],
  presets: [{ id: "text", title: "Small text", values: { kind: "text" } }],
  markup: (root, values) =>
    html`<div ${root}>${editInPlaceInside(
      values.kind === "text"
        ? { id: "xpui-edit-note", label: "Note", words: "Eight sheets of torn paper, scanned at 1200 dpi", kind: "text" }
        : { id: "xpui-edit-title", label: "Title", words: "Layered paper studies", kind: "heading" },
    )}</div>`,
});
