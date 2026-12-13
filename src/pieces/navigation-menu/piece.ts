import { definePiece, html } from "../../core/index.ts";
import { short } from "./example.ts";
import { navigationInside } from "./markup.ts";
import { defaults } from "./navigation-menu.ts";

export const piece = definePiece({
  name: "navigation-menu",
  title: "Navigation menu",
  version: "2.0.0",
  linkVersion: 1,
  files: { css: "navigation-menu.css", module: "navigation-menu.ts" },
  params: [
    {
      kind: "bool",
      id: "numbers",
      label: "Numbers",
      group: "Content",
      description: "In front of every row.",
      drives: { attr: "data-xpui-numbers" },
      default: false,
    },
    {
      kind: "bool",
      id: "stands",
      label: "Stands open",
      group: "Place",
      description: "The panel stands on the page, below the words, and one of them is always open.",
      drives: { attr: "data-xpui-stands" },
      default: false,
    },
    {
      kind: "number",
      id: "restMs",
      label: "Waits for",
      group: "Place",
      description: "How long a pointer rests on a word before its panel comes.",
      drives: { option: "restMs" },
      default: defaults.restMs,
      min: 0,
      max: 300,
      step: 10,
      unit: "ms",
    },
  ],
  presets: [{ id: "open", title: "Open on the page", values: { stands: true } }],
  markup: (root, { stands }) => html`<nav ${root} aria-label="Main">${navigationInside(short, { stands: stands === true })}</nav>`,
});
