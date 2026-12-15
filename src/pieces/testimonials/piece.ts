import { definePiece, html } from "../../core/index.ts";
import { blanks, voicesMarkup } from "./markup.ts";

export const piece = definePiece({
  name: "testimonials",
  title: "Testimonials",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "testimonials.css", module: "testimonials.ts" },
  params: [
    {
      kind: "number",
      id: "places",
      label: "Places",
      group: "Content",
      description: "How many voices it holds. Here they are empty places, to be filled with real words.",
      drives: { attr: "data-xpui-places" },
      default: 4,
      min: 1,
      max: 12,
      step: 1,
    },
  ],
  presets: [
    { id: "one", title: "One voice", values: { places: 1 } },
    { id: "many", title: "Twelve voices", values: { places: 12 } },
  ],
  markup: (root, { places }) => html`<section ${root}>${voicesMarkup(blanks(Number(places)))}</section>`,
});
