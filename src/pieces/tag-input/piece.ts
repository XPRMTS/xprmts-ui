import { definePiece, html } from "../../core/index.ts";
import { tagInputInside } from "./markup.ts";

export const piece = definePiece({
  name: "tag-input",
  title: "Tag input",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "tag-input.css", module: "tag-input.ts" },
  uses: ["form-field"],
  params: [
    {
      kind: "bool",
      id: "line",
      label: "One line",
      group: "Layout",
      description: "Keeps one height. When there is no more room, the oldest tags go into a count at the front.",
      drives: { attr: "data-xpui-line" },
      default: false,
    },
  ],
  markup: (root) =>
    html`<div ${root}>${tagInputInside({
      id: "xpui-tag-input-topics",
      name: "topics",
      label: "Topics",
      help: "A comma or Enter makes a tag.",
      tags: ["collage", "paper"],
    })}</div>`,
});
