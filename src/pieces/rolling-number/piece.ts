import { definePiece, html } from "../../core/index.ts";
import { rollingInside } from "./markup.ts";

export const piece = definePiece({
  name: "rolling-number",
  title: "Rolling number",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "rolling-number.css", module: "rolling-number.ts" },
  params: [
    {
      kind: "number",
      id: "size",
      label: "Size",
      group: "Shape",
      description: "How large the digits are.",
      drives: { css: "--xpui-rolling-number-size" },
      default: 40,
      min: 14,
      max: 96,
      step: 1,
      unit: "px",
    },
  ],
  presets: [{ id: "large", title: "Large", values: { size: 72 } }],
  markup: (root) => html`<span ${root}>${rollingInside("1,284")}</span>`,
});
