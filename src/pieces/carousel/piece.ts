import { definePiece, html } from "../../core/index.ts";
import { carouselInside } from "./markup.ts";
import { prints } from "./prints.ts";
import { defaults } from "./carousel.ts";

export const piece = definePiece({
  name: "carousel", title: "Carousel", version: "1.0.0", linkVersion: 1,
  files: { css: "carousel.css", module: "carousel.ts" },
  uses: ["button"],
  params: [
    {
      kind: "number", id: "tall", label: "Height", group: "Size",
      description: "The height of the row. The tallest picture fills it.",
      drives: { css: "--xpui-carousel-tall" }, default: 200, min: 140, max: 420, step: 4, unit: "px",
    },
    {
      kind: "number", id: "small", label: "Small ones", group: "Size",
      description: "How large the pictures beside the open one are. At 0.25 they are a quarter of their size.",
      drives: { option: "small" }, default: defaults.small, min: 0.14, max: 0.4, step: 0.01,
    },
  ],
  presets: [{ id: "tall", title: "Large", values: { tall: 320 } }],
  // the row inside says "Prints, carousel": the section around it has no name of its own, so it is read once
  markup: (root) => html`<section ${root}>${carouselInside(prints, { label: "Prints" })}</section>`,
});
