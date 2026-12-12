import { definePiece, html } from "../../core/index.ts";
import { badgeMarkup, badgeStates } from "./markup.ts";

const { archived: _, ...states } = badgeStates;
const names = Object.keys(states) as (keyof typeof states)[];

export const piece = definePiece({
  name: "badge",
  title: "Badge",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "badge.css", module: "badge.ts" },
  params: [
    {
      kind: "enum",
      id: "shows",
      label: "Shows",
      group: "Badge",
      description: "All four states, or one of them.",
      drives: { attr: "data-xpui-shows" },
      default: "all",
      options: [
        { value: "all", label: "All four" },
        { value: "draft", label: "Draft" },
        { value: "review", label: "In review" },
        { value: "ready", label: "Ready" },
        { value: "attention", label: "Needs attention" },
      ],
    },
    {
      kind: "number",
      id: "size",
      label: "Size",
      group: "Badge",
      description: "Larger or smaller, against the words on a button.",
      drives: { css: "--xpui-badge-size" },
      default: 1,
      min: 0.9,
      max: 1.8,
      step: 0.05,
    },
    {
      kind: "color",
      id: "review",
      label: "Colour on the way",
      group: "Colour",
      description: "The block of something that has begun and is not done.",
      drives: { css: "--xpui-badge-review" },
      default: "accent",
    },
  ],
  presets: [
    { id: "all", title: "Four states", values: {} },
    { id: "one", title: "One", values: { shows: "review" } },
    { id: "large", title: "Large", values: { size: 1.4 } },
  ],
  markup: (root, { shows }) => {
    const only = names.find((name) => name === shows);
    if (only) return html`<span ${root}>${badgeMarkup(only, states)}</span>`;
    return html`<ul ${root} data-xpui-pairs>
  ${names.map((name) => html`<li>${badgeMarkup(name, states)}</li>\n  `)}
</ul>`;
  },
});
