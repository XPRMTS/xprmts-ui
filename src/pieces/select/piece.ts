import { definePiece, html } from "../../core/index.ts";
import { selectInside } from "./markup.ts";

export const piece = definePiece({
  name: "select",
  title: "Select",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "select.css", module: "select.ts" },
  uses: ["form-field"],
  params: [
    {
      kind: "bool",
      id: "optional",
      label: "Optional",
      group: "State",
      description: "Says so beside the label, and lets the form go without it.",
      drives: { attr: "data-xpui-optional" },
      default: false,
    },
  ],
  presets: [{ id: "optional", title: "Optional", values: { optional: true } }],
  markup: (root, { optional }) =>
    html`<div ${root}><div class="xpui-form-field">${selectInside({
      id: "xpui-select-size",
      name: "size",
      label: "Paper size",
      optional,
      missing: "Choose a paper size.",
      options: ["A5", "A4", "A3", "A2"],
    })}</div></div>`,
});
