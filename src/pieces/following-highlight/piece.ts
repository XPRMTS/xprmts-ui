import { definePiece, html } from "../../core/index.ts";
import { followInside } from "./markup.ts";

export const piece = definePiece({
  name: "following-highlight",
  title: "Following highlight",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "following-highlight.css", module: "following-highlight.ts" },
  params: [
    {
      kind: "number",
      id: "strength",
      label: "Strength",
      group: "Light",
      description: "How much of the accent the patch of light takes.",
      drives: { css: "--xpui-following-highlight-strength" },
      default: 22,
      min: 6,
      max: 40,
      step: 1,
      unit: "%",
    },
  ],
  presets: [{ id: "strong", title: "Strong light", values: { strength: 36 } }],
  markup: (root) => html`<div ${root}>${followInside()}</div>`,
});
