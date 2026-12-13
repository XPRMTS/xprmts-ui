import { definePiece } from "../../core/index.ts";
import { segmentedSwitchTag, type SegmentedSwitchMarkup } from "./markup.ts";

const HOLDS: Readonly<Record<string, Pick<SegmentedSwitchMarkup, "label" | "choices" | "name">>> = {
  view: { label: "View", name: "view", choices: ["List", "Grid", "Details"] },
  format: { label: "Format", name: "format", choices: ["PDF", "PNG", "SVG"] },
  pages: { label: "Pages", name: "pages", choices: ["All", "This page"] },
};

export const piece = definePiece({
  name: "segmented-switch",
  title: "Segmented switch",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "segmented-switch.css", module: "segmented-switch.ts" },
  params: [
    {
      kind: "enum",
      id: "holds",
      label: "Choices",
      group: "Content",
      description: "Two to four, in words people know before they choose. What you put in is up to you.",
      drives: { attr: "data-xpui-holds" },
      default: "view",
      options: [
        { value: "view", label: "A view" },
        { value: "format", label: "A format" },
        { value: "pages", label: "Two choices" },
      ],
    },
    {
      kind: "enum",
      id: "size",
      label: "Size",
      group: "Shape",
      description: "Small is 36px high, and 44px where a thumb has to hit it.",
      drives: { attr: "data-xpui-size" },
      default: "medium",
      options: [
        { value: "medium", label: "Medium" },
        { value: "small", label: "Small" },
      ],
    },
    {
      kind: "bool",
      id: "fills",
      label: "Fill the width",
      group: "Shape",
      description: "As wide as the place it stands in. Switched off, all parts are as wide as the longest word.",
      drives: { attr: "data-xpui-fills" },
      default: false,
    },
    {
      kind: "bool",
      id: "disabled",
      label: "Switched off",
      group: "Use",
      description: "It shows what is chosen, and can’t be changed now.",
      drives: { attr: "data-xpui-off" },
      default: false,
    },
  ],
  presets: [
    { id: "view", title: "A view", values: {} },
    { id: "format", title: "Across a panel", values: { holds: "format", fills: true } },
    { id: "small", title: "In a toolbar", values: { holds: "pages", size: "small" } },
  ],
  markup: (root, { holds, disabled }) => segmentedSwitchTag(root, { ...HOLDS[holds]!, disabled }),
});
