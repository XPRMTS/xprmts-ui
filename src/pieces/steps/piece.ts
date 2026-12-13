import { definePiece, html } from "../../core/index.ts";
import { stepsInside } from "./markup.ts";

export const piece = definePiece({
  name: "steps",
  title: "Steps",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "steps.css", module: "steps.ts" },
  uses: ["button"],
  params: [
    {
      kind: "bool",
      id: "missing",
      label: "Missing ZIP code",
      group: "State",
      description: "Shows what’s missing from the address and holds the next step.",
      drives: { attr: "data-xpui-missing" },
      default: false,
    },
  ],
  presets: [{ id: "missing", title: "Incomplete address", values: { missing: true } }],
  markup: (root, { missing }) => html`<nav ${root} aria-label="Checkout steps">${stepsInside(
    ["Contact", "Address", "Delivery", "Check"], 2, missing ? "Add the missing ZIP code to your address." : "",
  )}</nav>`,
});
