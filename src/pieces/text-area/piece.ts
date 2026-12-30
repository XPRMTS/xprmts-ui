import { definePiece, html } from "../../core/index.ts";
import { textAreaInside } from "./markup.ts";
import { defaults } from "./text-area.ts";

export const piece = definePiece({
  name: "text-area",
  title: "Text area",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "text-area.css", module: "text-area.ts" },
  uses: ["form-field", "text-input"],
  params: [
    {
      kind: "number",
      id: "max",
      label: "Limit",
      group: "Count",
      description: "How many characters it may hold. It never cuts: past the limit the counter says how many to take out, and the form is held back.",
      drives: { option: "max" },
      default: defaults.max,
      min: 20,
      max: 2000,
      step: 10,
    },
    {
      kind: "number",
      id: "tallest",
      label: "Tallest",
      group: "Shape",
      description: "It grows with the text up to this height, and then scrolls.",
      drives: { css: "--xpui-text-area-tallest" },
      default: 360,
      min: 160,
      max: 800,
      step: 8,
      unit: "px",
    },
    {
      kind: "bool",
      id: "optional",
      label: "Optional",
      group: "State",
      description: "Mark the field as optional and allow an empty value on submission.",
      drives: { attr: "data-xpui-optional" },
      default: true,
    },
  ],
  presets: [{ id: "required", title: "Required", values: { optional: false } }],
  markup: (root, { optional }) => html`<div ${root}>${textAreaInside({ id: "xpui-text-area-input", optional })}</div>`,
});
