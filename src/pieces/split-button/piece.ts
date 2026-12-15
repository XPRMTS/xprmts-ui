import { definePiece, html } from "../../core/index.ts";
import { splitInside } from "./markup.ts";
import { defaults } from "./split-button.ts";

const actions = [
  { label: "Save", value: "save", done: "Saved" },
  { label: "Save a copy", value: "copy", done: "Copy saved" },
  { label: "Save as draft", value: "draft", done: "Draft saved" },
  { label: "Save and close", value: "close", done: "Saved, closed" },
];

export const piece = definePiece({
  name: "split-button",
  title: "Split button",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "split-button.css", module: "split-button.ts" },
  uses: ["button"],
  params: [
    {
      kind: "number",
      id: "holdMs",
      label: "Saved stays",
      group: "State",
      description: "How long it says that the work is done.",
      drives: { option: "holdMs" },
      default: defaults.holdMs,
      min: 600,
      max: 3000,
      step: 50,
      unit: "ms",
    },
  ],
  presets: [{ id: "longer", title: "Saved stays longer", values: { holdMs: 2000 } }],
  markup: (root) => html`<div ${root} role="group" aria-label="Save">${splitInside({ actions, more: "More ways to save" })}</div>`,
});
