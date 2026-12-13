import { definePiece, html } from "../../core/index.ts";
import { defaults } from "./film-grain.ts";
import { STRENGTH } from "./rate.ts";
import { grainLayer, grainStage } from "./markup.ts";

export const piece = definePiece({
  name: "film-grain",
  title: "Film grain",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "film-grain.css", module: "film-grain.ts" },
  params: [
    {
      kind: "enum",
      id: "covers",
      label: "Covers",
      group: "Grain",
      description: "The whole screen, or the one box it stands in. The split stage is for the library's own card: it is a box of its own and never lies over the page.",
      drives: { attr: "data-xpui-covers" },
      default: "page",
      options: [
        { value: "page", label: "The page" },
        { value: "box", label: "One box" },
        { value: "stage", label: "Split stage" },
      ],
    },
    {
      kind: "number",
      id: "strength",
      label: "Strength",
      group: "Grain",
      description: "At its default the look's own grain stands. Above 0.08 small text would fall under 4.5:1, so it stops there.",
      drives: { option: "strength" },
      default: defaults.strength,
      min: STRENGTH.least,
      max: STRENGTH.most,
      step: 0.01,
    },
  ],
  presets: [
    { id: "page", title: "Whole page", values: {} },
    { id: "box", title: "One box", values: { covers: "box" } },
    { id: "card", title: "Start page card", values: { covers: "stage" } },
  ],
  markup: (root, { covers }) => (covers === "stage" ? html`<div ${root} aria-hidden="true">${grainStage()}</div>` : html`<div ${root} aria-hidden="true">${grainLayer()}</div>`),
});
