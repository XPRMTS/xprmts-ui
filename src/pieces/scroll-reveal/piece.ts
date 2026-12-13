import { definePiece, html } from "../../core/index.ts";
import { sceneMarkup } from "./markup.ts";
import { defaults } from "./scroll-reveal.ts";

export const piece = definePiece({
  name: "scroll-reveal",
  title: "Scroll reveal",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "scroll-reveal.css", module: "scroll-reveal.ts" },
  params: [
    {
      kind: "number",
      id: "travel",
      label: "Travel",
      group: "Motion",
      description: "How far a part rises as it settles, at most 40% of its own height. Inside a surface it is 16px at most.",
      drives: { css: "--xpui-scroll-reveal-travel" },
      default: 22,
      min: 0,
      max: 40,
      step: 1,
      unit: "px",
    },
    {
      kind: "bool",
      id: "surface",
      label: "Inside a surface",
      group: "Motion",
      description: "On a card or a panel with little room under the parts: they travel 16px at most, so nothing is drawn past its edge.",
      drives: { attr: "data-xpui-surface" },
      default: false,
    },
    {
      kind: "enum",
      id: "parts",
      label: "Parts",
      group: "Content",
      description: "Each child rises on its own, or the whole block rises as one.",
      drives: { option: "parts" },
      default: defaults.parts,
      options: [
        { value: "children", label: "Each child" },
        { value: "self", label: "The whole block" },
      ],
    },
  ],
  presets: [
    { id: "block", title: "One block", values: { parts: "self" } },
    { id: "card", title: "Inside a card", values: { surface: true } },
  ],
  markup: (root) => html`<div ${root}>
  ${sceneMarkup()}
</div>`,
});
