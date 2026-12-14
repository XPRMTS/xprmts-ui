import { attributes, definePiece, html } from "../../core/index.ts";
import { defaults } from "./count-badge.ts";
import { countInside } from "./markup.ts";

export const piece = definePiece({
  name: "count-badge",
  title: "Count badge",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "count-badge.css", module: "count-badge.ts" },
  uses: ["button"],
  params: [
    {
      kind: "number",
      id: "count",
      label: "Unread updates",
      group: "Count",
      description: "Zero hides the badge. The inbox keeps the full count above the display limit.",
      drives: { attr: "data-xpui-count" },
      default: 3,
      min: 0,
      max: 1000,
      step: 1,
    },
    {
      kind: "number",
      id: "max",
      label: "Display limit",
      group: "Count",
      description: "Above this limit, the badge adds a plus sign. For example, 100 unread shows as 99+.",
      drives: { option: "max" },
      default: defaults.max,
      min: 1,
      max: 999,
      step: 1,
    },
    {
      kind: "color",
      id: "color",
      label: "Color",
      group: "Color",
      description: "The color of the stamp.",
      drives: { css: "--xpui-count-badge-color" },
      default: "accent",
    },
  ],
  presets: [
    { id: "empty", title: "All read", values: { count: 0 } },
    { id: "one", title: "One unread", values: { count: 1 } },
    { id: "limit", title: "At the limit", values: { count: 9, max: 9 } },
    { id: "small", title: "Over the limit", values: { count: 12, max: 9 } },
  ],
  markup: (root, { max, count }) => {
    // rootAttributes writes non-default counts. Include the default in standalone HTML as well.
    const initial = count === 3 ? { "data-xpui-count": "3" } : count === 0 ? { "data-xpui-empty": "" } : {};
    return html`<div ${root} ${attributes(initial)} data-xpui-noun="unread">
  ${countInside({ count: Number(count), max: Number(max), noun: "unread" })}
</div>`;
  },
});
