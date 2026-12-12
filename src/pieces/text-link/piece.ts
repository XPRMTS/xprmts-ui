import { definePiece } from "../../core/index.ts";
import { textLinkMarkup } from "./markup.ts";

export const piece = definePiece({
  name: "text-link",
  title: "Text link",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "text-link.css", module: "text-link.ts" },
  params: [
    {
      kind: "enum",
      id: "leads",
      label: "Leads",
      group: "Link",
      description: "The straight arrow stays on this site, the one that turns up leaves it.",
      drives: { attr: "data-xpui-leads" },
      default: "here",
      options: [
        { value: "here", label: "To a page here" },
        { value: "away", label: "To another site" },
      ],
    },
    {
      kind: "enum",
      id: "place",
      label: "Place",
      group: "Link",
      description: "Alone, it is tall enough for a finger. In a sentence it takes the type around it.",
      drives: { attr: "data-xpui-place" },
      default: "alone",
      options: [
        { value: "alone", label: "Alone" },
        { value: "sentence", label: "In a sentence" },
      ],
    },
    {
      kind: "color",
      id: "line",
      label: "Line colour",
      group: "Line",
      description: "The line that is drawn when you point at it.",
      drives: { css: "--xpui-text-link-line" },
      default: "lit",
    },
    {
      kind: "number",
      id: "weight",
      label: "Line weight",
      group: "Line",
      description: "How thick the line and the arrow are, against the size of the text.",
      drives: { css: "--xpui-text-link-weight" },
      default: 0.09,
      min: 0.05,
      max: 0.2,
      step: 0.01,
      unit: "em",
    },
    {
      kind: "number",
      id: "draw",
      label: "Draw time",
      group: "Line",
      description: "How long the line takes. A click never waits for it.",
      drives: { css: "--xpui-text-link-draw" },
      default: 1,
      min: 0.25,
      max: 3,
      step: 0.05,
    },
  ],
  presets: [
    { id: "here", title: "Stays here", values: {} },
    { id: "away", title: "Leaves the site", values: { leads: "away" } },
  ],
  markup: (root, { leads }) =>
    textLinkMarkup(root, leads === "away" ? { words: "Open the map", href: "https://www.openstreetmap.org", leads } : { words: "See all messages", href: "#messages", leads }),
});
