import { definePiece, html } from "../../core/index.ts";
import { badgeMarkup, badgeStates } from "./markup.ts";

const { past: _, ...states } = badgeStates;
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
        { value: "waiting", label: "Queued" },
        { value: "working", label: "Building" },
        { value: "done", label: "Live" },
        { value: "attention", label: "Needs attention" },
      ],
    },
    {
      kind: "enum",
      id: "size",
      label: "Size",
      group: "Badge",
      description: "Normal beside text, large beside a title.",
      drives: { attr: "data-xpui-size" },
      default: "normal",
      options: [
        { value: "normal", label: "Normal" },
        { value: "large", label: "Large" },
      ],
    },
    {
      kind: "color",
      id: "working",
      label: "Colour on the way",
      group: "Colour",
      description: "The block of something that has begun and is not done.",
      drives: { css: "--xpui-badge-working" },
      default: "accent",
    },
  ],
  presets: [
    { id: "all", title: "Four states", values: {} },
    { id: "one", title: "One", values: { shows: "working" } },
    { id: "large", title: "Large", values: { size: "large" } },
  ],
  markup: (root, { shows }) => {
    const only = names.find((name) => name === shows);
    if (only) return html`<span ${root}>${badgeMarkup(only, states)}</span>`;
    return html`<ul ${root} data-xpui-pairs>
  ${names.map((name) => html`<li>${badgeMarkup(name, states)}</li>\n  `)}
</ul>`;
  },
});
