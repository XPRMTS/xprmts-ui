import { definePiece, html } from "../../core/index.ts";
import { statInside } from "./markup.ts";

export const piece = definePiece({
  name: "stat-card",
  title: "Stat card",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "stat-card.css", module: "stat-card.ts" },
  uses: ["rolling-number"],
  params: [
    {
      kind: "enum",
      id: "number",
      label: "The number",
      group: "Content",
      description: "A long number gets less large, so that it and the earlier one still stand side by side.",
      drives: { attr: "data-xpui-number" },
      default: "short",
      options: [
        { value: "short", label: "Short, 1,284" },
        { value: "long", label: "Long, 1,284,930" },
      ],
    },
  ],
  presets: [{ id: "long", title: "A long number", values: { number: "long" } }],
  markup: (root, { number }) =>
    html`<div ${root}>${statInside(
      number === "long"
        ? { name: "Visits", number: "1,284,930", change: "12% more than last week", trend: "up", earlier: { number: "1,147,259", date: "Dec 5" }, compare: "Compare with last week" }
        : { name: "Visits", number: "1,284", change: "12% more than last week", trend: "up", earlier: { number: "1,146", date: "Dec 5" }, compare: "Compare with last week" },
    )}</div>`,
});
