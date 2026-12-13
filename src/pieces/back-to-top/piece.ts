import { definePiece, html } from "../../core/index.ts";
import { defaults } from "./back-to-top.ts";
import { backInside } from "./markup.ts";

export const piece = definePiece({
  name: "back-to-top",
  title: "Back to top",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "back-to-top.css", module: "back-to-top.ts" },
  uses: ["button"],
  params: [
    {
      kind: "number",
      id: "after",
      label: "Appears after screens",
      group: "State",
      description: "How many screens down the page has to be before there is something to go back to.",
      drives: { option: "after" },
      default: defaults.after,
      min: 0.25,
      max: 4,
      step: 0.25,
    },
  ],
  presets: [{ id: "early", title: "Early", values: { after: 0.5 } }],
  markup: (root) => html`<span ${root}>${backInside()}</span>`,
});
