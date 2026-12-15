import { definePiece, html } from "../../core/index.ts";
import { defaults } from "./feature-grid.ts";
import { gridInside, samples } from "./markup.ts";

export const piece = definePiece({
  name: "feature-grid",
  title: "Feature grid",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "feature-grid.css", module: "feature-grid.ts" },
  params: [
    {
      kind: "number",
      id: "count",
      label: "Cells",
      group: "Shape",
      description: "How many features the example shows.",
      drives: { attr: "data-xpui-count" },
      default: 6,
      min: 1,
      max: 6,
      step: 1,
    },
    {
      kind: "enum",
      id: "columns",
      label: "Most columns",
      group: "Shape",
      description: "How many cells stand side by side where there is room. Under 400px they stack, and Two keeps two down to 300px.",
      drives: { attr: "data-xpui-columns" },
      default: "3",
      options: [
        { value: "2", label: "Two" },
        { value: "3", label: "Three" },
      ],
    },
    {
      kind: "number",
      id: "runMs",
      label: "Run",
      group: "Behaviour",
      description: "How long the cell someone looks at takes to show its feature, once. Then it stands still.",
      drives: { option: "runMs" },
      default: defaults.runMs,
      min: 1200,
      max: 4000,
      step: 100,
      unit: "ms",
    },
  ],
  presets: [{ id: "four", title: "Four cells", values: { count: 4, columns: "2" } }],
  markup: (root, { count }) => html`<div ${root}>${gridInside(samples.slice(0, Math.max(1, Math.min(samples.length, Number(count) || 0))))}</div>`,
});
