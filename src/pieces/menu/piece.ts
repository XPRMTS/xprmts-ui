import { definePiece, html, type Html } from "../../core/index.ts";
import { menuTag, type MenuWords } from "./markup.ts";
import { defaults } from "./menu.ts";

const icon = (lines: Html): Html => html`<svg class="xpui-menu__icon" viewBox="0 0 16 16" aria-hidden="true">${lines}</svg>`;
const pen = icon(html`<path d="M10.9 2.9l2.2 2.2-7.6 7.6-2.9.7.7-2.9z"/>`);
const copy = icon(html`<rect x="5.6" y="5.6" width="7.6" height="7.6" rx="1.8"/><path d="M10.4 3.2v-.1a1 1 0 0 0-1-1H3.6a1.5 1.5 0 0 0-1.5 1.5v5.8a1 1 0 0 0 1 1h.1"/>`);
const folder = icon(html`<path d="M2 4.6c0-.8.6-1.4 1.4-1.4h2.5l1.5 1.7h5.2c.8 0 1.4.6 1.4 1.4v5c0 .8-.6 1.4-1.4 1.4H3.4c-.8 0-1.4-.6-1.4-1.4z"/>`);
const bin = icon(html`<path d="M2.8 4.3h10.4M6.2 4.3V2.6h3.6v1.7M4.2 4.3l.6 9h6.4l.6-9M6.8 7v3.6M9.2 7v3.6"/>`);

const HOLDS: Readonly<Record<string, MenuWords>> = {
  file: {
    label: "Options",
    name: "Options for Brand guide.pdf",
    items: [
      { label: "Rename", value: "rename", icon: pen, key: { press: "F2", shown: "F2" } },
      { label: "Duplicate", value: "duplicate", icon: copy },
      { label: "Move to folder", value: "move", icon: folder },
      { label: "Delete", value: "delete", icon: bin, key: { press: "Delete", shown: "Del" }, takesAway: true },
    ],
  },
  order: {
    label: "Arrange",
    name: "Arrange",
    items: [
      { label: "Bring to front", value: "front" },
      { label: "Send to back", value: "back" },
      { label: "Group", value: "group" },
      { label: "Ungroup", value: "ungroup", off: true },
    ],
  },
  links: {
    label: "Go to",
    name: "Go to",
    items: [
      { label: "Files", value: "files", href: "#files" },
      { label: "People", value: "people", href: "#people" },
      { label: "Settings", value: "settings", href: "#settings" },
    ],
  },
};

export const piece = definePiece({
  name: "menu",
  title: "Menu",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "menu.css", module: "menu.ts" },
  uses: ["button"],
  params: [
    {
      kind: "enum",
      id: "holds",
      label: "Holds",
      group: "Content",
      description: "What can be done with a file, choices in plain words with one that can't be chosen now, or links.",
      drives: { attr: "data-xpui-holds" },
      default: "file",
      options: [
        { value: "file", label: "File options" },
        { value: "order", label: "Plain words" },
        { value: "links", label: "Links" },
      ],
    },
    {
      kind: "enum",
      id: "side",
      label: "Opens",
      group: "Place",
      description: "It turns to the other side by itself where there is more room.",
      drives: { option: "side" },
      default: defaults.side,
      options: [
        { value: "below", label: "Below" },
        { value: "above", label: "Above" },
      ],
    },
    {
      kind: "enum",
      id: "align",
      label: "Lines up",
      group: "Place",
      description: "Which edges of the button and the menu meet. At the edge of the window the other edges meet.",
      drives: { option: "align" },
      default: defaults.align,
      options: [
        { value: "start", label: "Start" },
        { value: "center", label: "Middle" },
        { value: "end", label: "End" },
      ],
    },
    {
      kind: "number",
      id: "width",
      label: "Least width",
      group: "Place",
      description: "It gets wider when its words or its button need it.",
      drives: { css: "--xpui-menu-width" },
      default: 212,
      min: 120,
      max: 360,
      step: 4,
      unit: "px",
    },
    {
      kind: "bool",
      id: "stands",
      label: "Stands open",
      group: "Place",
      description: "It is open from the start, in a place of its own on the page. Once closed, it opens over the page.",
      drives: { attr: "data-xpui-stands" },
      default: false,
    },
  ],
  presets: [
    { id: "file", title: "File options", values: {} },
    { id: "order", title: "Plain words", values: { holds: "order", width: 180 } },
    { id: "links", title: "Links, opening upwards", values: { holds: "links", side: "above", width: 156 } },
    { id: "open", title: "Standing open", values: { stands: true, align: "end" } },
  ],
  markup: (root: Html, { holds, side, stands }) => menuTag(root, { ...HOLDS[holds]!, ...(stands && { at: side }) }),
});
