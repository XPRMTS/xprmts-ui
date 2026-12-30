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
      description: "Mark the field as optional and allow an empty value on submission.",
      drives: { attr: "data-xpui-optional" },
      default: false,
    },
    {
      kind: "enum",
      id: "size",
      label: "Size",
      group: "Shape",
      description: "Small controls are 36px high, increasing to 44px for touch input.",
      drives: { attr: "data-xpui-size" },
      default: "medium",
      options: [
        { value: "medium", label: "Medium" },
        { value: "small", label: "Small" },
      ],
    },
    {
      kind: "enum",
      id: "label",
      label: "Label",
      group: "Shape",
      description: "Hide the label visually when the row already has one. Keep the accessible name.",
      drives: { attr: "data-xpui-label" },
      default: "shown",
      options: [
        { value: "shown", label: "Shown" },
        { value: "hidden", label: "Hidden" },
      ],
    },
  ],
  presets: [
    { id: "optional", title: "Optional", values: { optional: true } },
    { id: "small", title: "Small", values: { size: "small" } },
  ],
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
