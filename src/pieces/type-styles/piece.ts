import { definePiece, html } from "../../core/index.ts";
import { catalogInside, specimenInside } from "./markup.ts";

export const piece = definePiece({
  name: "type-styles",
  title: "Type styles",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "type-styles.css", module: "type-styles.ts" },
  params: [
    {
      kind: "enum",
      id: "show",
      label: "Show",
      group: "Shape",
      description: "A short specimen, or every style under its name.",
      drives: { attr: "data-xpui-show" },
      default: "specimen",
      options: [
        { value: "specimen", label: "A specimen" },
        { value: "all", label: "Every style" },
      ],
    },
  ],
  presets: [{ id: "all", title: "Every style", values: { show: "all" } }],
  markup: (root, { show }) => html`<div ${root}>${show === "all" ? catalogInside() : specimenInside()}</div>`,
});
