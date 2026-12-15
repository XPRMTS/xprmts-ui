import { definePiece, html } from "../../core/index.ts";
import { reorderableRows } from "./markup.ts";

export const piece = definePiece({
  name: "reorderable-list",
  title: "Reorderable list",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "reorderable-list.css", module: "reorderable-list.ts" },
  uses: ["button"],
  params: [],
  markup: (root) =>
    html`<ul ${root}>${reorderableRows("order", [
      { value: "scan", title: "Scan the torn paper", line: "Eight sheets, 1200 dpi", top: "To top" },
      { value: "layer", title: "Layer the collage", top: "To top" },
      { value: "proof", title: "Check the color proof", line: "Hold it next to the screen, in daylight, before anything is printed", top: "To top" },
      { value: "pack", title: "Pack the prints", top: "To top" },
      { value: "send", title: "Send the proofs", line: "The tracking number goes to the buyer", top: "To top" },
    ])}</ul>`,
});
