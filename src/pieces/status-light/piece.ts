import { definePiece, html } from "../../core/index.ts";
import { statusInside } from "./markup.ts";
import { defaults } from "./status-light.ts";

export const piece = definePiece({
  name: "status-light",
  title: "Status light",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "status-light.css", module: "status-light.ts" },
  params: [
    {
      kind: "enum",
      id: "state",
      label: "State",
      group: "State",
      description: "Each has its own shape and its own word, so nobody needs the colour.",
      drives: { attr: "data-xpui-state" },
      default: "online",
      options: [
        { value: "online", label: "Online" },
        { value: "busy", label: "Busy" },
        { value: "away", label: "Away" },
        { value: "offline", label: "Offline" },
      ],
    },
    {
      kind: "enum",
      id: "size",
      label: "Size",
      group: "Shape",
      description: "Small beside a name, large where it stands alone. Both glow in their own colour, and the large one breathes.",
      drives: { attr: "data-xpui-size" },
      default: "small",
      options: [
        { value: "small", label: "Small" },
        { value: "large", label: "Large" },
      ],
    },
    {
      kind: "bool",
      id: "word",
      label: "Show the word",
      group: "Shape",
      description: "Without it a screen reader still says the state.",
      drives: { attr: "data-xpui-word" },
      default: true,
    },
    {
      kind: "bool",
      id: "breathes",
      label: "Breathes",
      group: "State",
      description: "The large one, while it is online: its glow rises and falls slowly. Nothing else moves at rest.",
      drives: { option: "breathes" },
      default: defaults.breathes,
    },
  ],
  presets: [
    { id: "large", title: "Large", values: { size: "large" } },
    { id: "busy", title: "Busy", values: { state: "busy" } },
    { id: "away", title: "Away", values: { state: "away" } },
    { id: "offline", title: "Offline", values: { state: "offline" } },
  ],
  markup: (root, { state, size }) => html`<span ${root}>${statusInside({ state, size })}</span>`,
});
