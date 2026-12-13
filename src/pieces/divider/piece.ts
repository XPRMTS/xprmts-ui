import { definePiece, html } from "../../core/index.ts";
import { dividerWord } from "./markup.ts";

export const piece = definePiece({
  name: "divider",
  title: "Divider",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "divider.css", module: "divider.ts" },
  params: [
    {
      kind: "enum",
      id: "word",
      label: "Word",
      group: "Shape",
      description: "A word for what comes next, or only the line.",
      drives: { attr: "data-xpui-word" },
      default: "middle",
      options: [
        { value: "middle", label: "In the middle" },
        { value: "start", label: "At the start" },
        { value: "none", label: "None" },
      ],
    },
  ],
  presets: [
    { id: "start", title: "Word at the start", values: { word: "start" } },
    { id: "line", title: "Only the line", values: { word: "none" } },
  ],
  markup: (root, { word }) => (word === "none" ? html`<hr ${root}>` : html`<div ${root}>${dividerWord("Earlier")}</div>`),
});
