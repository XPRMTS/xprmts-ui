import { definePiece, html } from "../../core/index.ts";
import { defaults } from "./count-badge.ts";
import { countInside } from "./markup.ts";

export const piece = definePiece({
  name: "count-badge",
  title: "Count badge",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "count-badge.css", module: "count-badge.ts" },
  uses: ["button"],
  params: [
    {
      kind: "number",
      id: "max",
      label: "Largest figure",
      group: "Count",
      description: "A bigger count shows this number with a plus, and keeps the width it has.",
      drives: { option: "max" },
      default: defaults.max,
      min: 9,
      max: 999,
      step: 1,
    },
    {
      kind: "color",
      id: "color",
      label: "Color",
      group: "Color",
      description: "The color of the stamp.",
      drives: { css: "--xpui-count-badge-color" },
      default: "accent",
    },
  ],
  presets: [{ id: "small", title: "Stops at 9", values: { max: 9 } }],
  markup: (root, { max }) => html`<div ${root} data-xpui-count="3" data-xpui-noun="unread">
  ${countInside({ count: 3, max: Number(max), noun: "unread" })}
</div>`,
});
