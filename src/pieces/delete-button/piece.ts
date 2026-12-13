import { definePiece, html } from "../../core/index.ts";
import { defaults } from "./delete-button.ts";
import { deleteInside } from "./markup.ts";

export const piece = definePiece({
  name: "delete-button",
  title: "Delete button",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "delete-button.css", module: "delete-button.ts" },
  uses: ["button"],
  params: [
    {
      kind: "number",
      id: "askMs",
      label: "Asks for",
      group: "State",
      description: "How long the question stands before the button goes back by itself.",
      drives: { option: "askMs" },
      default: defaults.askMs,
      min: 2000,
      max: 10000,
      step: 500,
      unit: "ms",
    },
  ],
  presets: [{ id: "patient", title: "Asks for longer", values: { askMs: 8000 } }],
  markup: (root) => html`<span ${root}>${deleteInside({ label: "Delete", ask: "Delete for good?" })}</span>`,
});
