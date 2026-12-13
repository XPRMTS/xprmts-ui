import { definePiece, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { copyMarkup, popoverTag, type PopoverWords } from "./markup.ts";
import { defaults } from "./popover.ts";

const HOLDS: Readonly<Record<string, PopoverWords>> = {
  link: {
    label: "Share",
    title: "Share this project",
    text: "Anyone with the link can look at it.",
    body: copyMarkup({ name: "Link", value: "relaunch.example", copy: "Copy", copied: "Copied", failed: "Failed" }),
  },
  words: {
    label: "Who can open it?",
    title: "Only people you add",
    text: "They can read it and leave comments. Changing it stays with you.",
    body: html`<div class="xpui-popover__foot">${buttonMarkup({ label: "Add people", kind: "quiet", extra: { "data-xpui-close": "" } })}</div>`,
  },
};

export const piece = definePiece({
  name: "popover",
  title: "Popover",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "popover.css", module: "popover.ts" },
  uses: ["button"],
  params: [
    {
      kind: "enum",
      id: "holds",
      label: "Holds",
      group: "Content",
      description: "A link to copy, or a few words that explain. What you put in is up to you.",
      drives: { attr: "data-xpui-holds" },
      default: "link",
      options: [
        { value: "link", label: "A link" },
        { value: "words", label: "Words" },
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
      description: "Which edges of the button and the panel meet. At the edge of the window the other edges meet.",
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
      label: "Width",
      group: "Place",
      description: "Of the panel. In a narrow window it is as wide as there is room.",
      drives: { css: "--xpui-popover-width" },
      default: 316,
      min: 220,
      max: 480,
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
    { id: "share", title: "A link to share", values: {} },
    { id: "words", title: "An explanation", values: { holds: "words", width: 280 } },
    { id: "open", title: "Standing open", values: { stands: true, align: "end" } },
  ],
  markup: (root: Html, { holds, side, stands }) => popoverTag(root, { ...HOLDS[holds]!, ...(stands && { at: side }) }),
});
