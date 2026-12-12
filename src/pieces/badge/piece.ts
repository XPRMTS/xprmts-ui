import { definePiece, html, type Html } from "../../core/index.ts";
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
      kind: "bool",
      id: "changes",
      label: "Can change",
      group: "Badge",
      description: "Keeps the room of every word it can show. Switch it off for one that stays as it is.",
      drives: { attr: "data-xpui-changes" },
      default: true,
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
  markup: (root, { shows, changes }) => {
    const badge = (name: (typeof names)[number]): Html => badgeMarkup(name, changes ? states : { [name]: states[name] });
    const only = names.find((name) => name === shows);
    if (only) return html`<span ${root}>${badge(only)}</span>`;
    // without the room for other words there are no columns, and they follow each other like words
    return html`<ul ${root}${changes ? html` data-xpui-pairs` : ""}>
  ${names.map((name) => html`<li>${badge(name)}</li>\n  `)}
</ul>`;
  },
});
