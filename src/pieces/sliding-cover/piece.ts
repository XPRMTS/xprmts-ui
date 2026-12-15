import { definePiece, html } from "../../core/index.ts";
import { coverInside } from "./markup.ts";

export const piece = definePiece({
  name: "sliding-cover",
  title: "Sliding cover",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "sliding-cover.css", module: "sliding-cover.ts" },
  uses: ["button"],
  params: [
    {
      kind: "enum",
      id: "side",
      label: "Slide toward",
      group: "Place",
      description: "The side the cover slides off to, and comes back from. On a page written from the right the sides swap.",
      drives: { attr: "data-xpui-side" },
      default: "end",
      options: [
        { value: "end", label: "The end" },
        { value: "start", label: "The start" },
      ],
    },
    {
      kind: "enum", id: "position", label: "Start", group: "State",
      description: "Start with the sleeve closed, partly pulled aside, or off the print.",
      drives: { attr: "data-xpui-position" }, default: "closed",
      options: [{ value: "closed", label: "Closed" }, { value: "peek", label: "Peek" }, { value: "open", label: "Open" }],
    },
  ],
  presets: [
    { id: "closed", title: "Closed · pull right", values: { position: "closed" } },
    { id: "peek", title: "Peek · pull left", values: { position: "peek", side: "start" } },
    { id: "open", title: "Open · slide back", values: { position: "open" } },
  ],
  markup: (root, { position }) => html`<div ${root}>${coverInside({ open: position === "open" })}</div>`,
});
