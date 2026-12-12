import { definePiece, html } from "../../core/index.ts";
import { tagMarkup } from "./markup.ts";

export const piece = definePiece({
  name: "badge",
  title: "Badge",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "badge.css", module: "badge.ts" },
  params: [
    {
      kind: "enum",
      id: "edge",
      label: "Bottom edge",
      group: "Style",
      description: "Small marks like a ruler, one more line, or nothing.",
      drives: { attr: "data-xpui-edge" },
      default: "marks",
      options: [
        { value: "marks", label: "Marks" },
        { value: "line", label: "Line" },
        { value: "none", label: "None" },
      ],
    },
    {
      kind: "number",
      id: "step",
      label: "Mark spacing",
      group: "Style",
      description: "The space between two marks.",
      drives: { css: "--xpui-badge-step" },
      default: 4,
      min: 3,
      max: 10,
      step: 1,
      unit: "px",
    },
    {
      kind: "number",
      id: "scale",
      label: "Size",
      group: "Style",
      description: "Larger or smaller, against the text around it.",
      drives: { css: "--xpui-badge-scale" },
      default: 1,
      min: 0.9,
      max: 1.8,
      step: 0.05,
    },
    {
      kind: "bool",
      id: "capitals",
      label: "Capitals",
      group: "Style",
      description: "Sets the words in capitals.",
      drives: { attr: "data-xpui-capitals" },
      default: false,
    },
    {
      kind: "color",
      id: "live",
      label: "Live colour",
      group: "Colour",
      description: "The colour of a badge that says something is on.",
      drives: { css: "--xpui-badge-live" },
      default: "lit",
    },
  ],
  presets: [
    { id: "marks", title: "Marks", values: {} },
    { id: "line", title: "Line", values: { edge: "line" } },
    { id: "large", title: "Large", values: { scale: 1.3 } },
  ],
  markup: (root) => html`<ul ${root}>
  <li>${tagMarkup("Default")}</li>
  <li>${tagMarkup("New", "solid")}</li>
  <li>${tagMarkup("Live", "live")}</li>
  <li>${tagMarkup("Draft", "draft")}</li>
  <li>${tagMarkup("Archived", "archived")}</li>
</ul>`,
});
