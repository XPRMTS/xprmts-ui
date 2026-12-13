import { definePiece, html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { changingLine, heard } from "./markup.ts";

export const piece = definePiece({
  name: "changing-label",
  title: "Changing label",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "changing-label.css", module: "changing-label.ts" },
  uses: ["button"],
  params: [
    {
      kind: "enum",
      id: "in",
      label: "Stands",
      group: "Content",
      description: "On a button that says how its work goes, or in a line of text that keeps up with something.",
      drives: { attr: "data-xpui-in" },
      default: "button",
      options: [
        { value: "button", label: "On a button" },
        { value: "text", label: "In a text" },
      ],
    },
  ],
  presets: [{ id: "text", title: "In a text", values: { in: "text" } }],
  markup: (root, values) =>
    values.in === "text"
      ? html`<p ${root}>${changingLine(["2 files chosen", "3 files chosen", "12 files chosen"])}</p>`
      : html`<span ${root}>${buttonMarkup({ slice: "none", label: changingLine(["Save changes", "Saving changes", "Saved changes"], false) })}${heard()}</span>`,
});
