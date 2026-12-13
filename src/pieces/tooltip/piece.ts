import { definePiece, html, type Html } from "../../core/index.ts";
import { tooltipTag, type TooltipWords } from "./markup.ts";
import { defaults } from "./tooltip.ts";

const icon = (lines: Html): Html => html`<svg class="xpui-tooltip__icon" viewBox="0 0 18 18" aria-hidden="true">${lines}</svg>`;
const down = icon(html`<path d="M9 2.8v8.4M5.6 8 9 11.4 12.4 8M3 14.8h12"/>`);
const link = icon(html`<path d="M7.6 10.4a3 3 0 0 0 4.3 0l2.3-2.3a3 3 0 0 0-4.3-4.3l-.9.9"/><path d="M10.4 7.6a3 3 0 0 0-4.3 0L3.8 9.9a3 3 0 0 0 4.3 4.3l.9-.9"/>`);
const folder = icon(html`<path d="M2.2 5.2c0-.9.7-1.6 1.6-1.6h2.8l1.7 1.9h5.9c.9 0 1.6.7 1.6 1.6v5.7c0 .9-.7 1.6-1.6 1.6H3.8c-.9 0-1.6-.7-1.6-1.6z"/>`);
const star = icon(html`<path d="m9 2.6 2 4 4.4.6-3.2 3.1.8 4.4L9 12.6l-4 2.1.8-4.4-3.2-3.1L7 6.6z"/>`);
const bin = icon(html`<path d="M3 4.8h12M7 4.8V3h4v1.8M4.7 4.8l.7 10.2h7.2l.7-10.2M7.6 7.9v4M10.4 7.9v4"/>`);

const HOLDS: Readonly<Record<string, TooltipWords>> = {
  icons: {
    name: "Brand guide.pdf",
    tools: [
      { label: "Download", value: "download", icon: down, key: { press: "D", shown: "D" } },
      { label: "Copy link", value: "link", icon: link, key: { press: "C", shown: "C" } },
      { label: "Move to folder", value: "move", icon: folder, key: { press: "M", shown: "M" } },
      { label: "Add to favorites", value: "favourite", icon: star, key: { press: "F", shown: "F" } },
      { label: "Move to bin", value: "bin", icon: bin },
    ],
  },
  words: {
    name: "Access",
    tools: [
      { label: "View", value: "view", more: "Open the file and read it" },
      { label: "Comment", value: "comment", more: "Read it and write in the margin" },
      { label: "Edit", value: "edit", more: "Change the file itself" },
    ],
  },
};

export const piece = definePiece({
  name: "tooltip",
  title: "Tooltip",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "tooltip.css", module: "tooltip.ts" },
  params: [
    {
      kind: "enum",
      id: "holds",
      label: "Holds",
      group: "Content",
      description: "Tools that are only icons, so the plate says their names, or tools with words, and it says more about them.",
      drives: { attr: "data-xpui-holds" },
      default: "icons",
      options: [
        { value: "icons", label: "Icons" },
        { value: "words", label: "Words" },
      ],
    },
    {
      kind: "enum",
      id: "side",
      label: "Comes",
      group: "Place",
      description: "It turns to the other side by itself where there is more room.",
      drives: { option: "side" },
      default: defaults.side,
      options: [
        { value: "above", label: "Above" },
        { value: "below", label: "Below" },
      ],
    },
    {
      kind: "number",
      id: "wait",
      label: "Wait",
      group: "Movement",
      description: "How long a pointer rests on a tool before its name comes. By keyboard it is there at once.",
      drives: { option: "wait" },
      default: defaults.wait,
      min: 0,
      max: 1000,
      step: 20,
      unit: "ms",
    },
    {
      kind: "bool",
      id: "stands",
      label: "Stands open",
      group: "Place",
      description: "One name is there from the start, in a place of its own beside the row, and it never covers the page.",
      drives: { attr: "data-xpui-stands" },
      default: false,
    },
  ],
  presets: [
    { id: "icons", title: "Icons and their names", values: {} },
    { id: "words", title: "Words that say more, below", values: { holds: "words", side: "below" } },
    { id: "open", title: "Standing open", values: { stands: true } },
  ],
  markup: (root: Html, { holds, side, stands }) => tooltipTag(root, { ...HOLDS[holds]!, ...(stands && { at: side }) }),
});
