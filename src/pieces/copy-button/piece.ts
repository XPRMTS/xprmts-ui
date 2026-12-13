import { definePiece, html } from "../../core/index.ts";
import { defaults } from "./copy-button.ts";
import { copyInside } from "./markup.ts";

export const piece = definePiece({
  name: "copy-button",
  title: "Copy button",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "copy-button.css", module: "copy-button.ts" },
  uses: ["button"],
  params: [
    {
      kind: "bool",
      id: "shown",
      label: "Show the text",
      group: "Shape",
      description: "Puts what is copied in front of the button, on one surface with it.",
      drives: { attr: "data-xpui-shown" },
      default: false,
    },
    {
      kind: "number",
      id: "holdMs",
      label: "Copied stays",
      group: "State",
      description: "How long it says that it has copied before it goes back.",
      drives: { option: "holdMs" },
      default: defaults.holdMs,
      min: 800,
      max: 4000,
      step: 100,
      unit: "ms",
    },
  ],
  presets: [{ id: "shown", title: "With the text", values: { shown: true } }],
  markup: (root, { shown }) => html`<span ${root}>${copyInside({ text: "gap: 12px;", shown })}</span>`,
});
