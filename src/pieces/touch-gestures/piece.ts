import { definePiece, html } from "../../core/index.ts";
import { gesturesInside, type Plate } from "./markup.ts";

const PLATES: readonly Plate[] = [
  { title: "Harbor", tone: "block" },
  { title: "Salt Flat", tone: "paper" },
  { title: "North Light", tone: "accent" },
  { title: "Low Tide", tone: "plain" },
];

export const piece = definePiece({
  name: "touch-gestures",
  title: "Touch gestures",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "touch-gestures.css", module: "touch-gestures.ts" },
  uses: ["button"],
  params: [],
  presets: [],
  markup: (root) =>
    html`<div ${root}>${gesturesInside({
      plates: PLATES,
      about: { title: "Harbor series", words: "Four digital mixed-media collages, 2026. Printed on cotton rag, 40 by 50 cm." },
    })}</div>`,
});
