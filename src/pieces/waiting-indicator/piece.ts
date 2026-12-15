import { definePiece, html } from "../../core/index.ts";
import { waitingInside } from "./markup.ts";
import { defaults } from "./waiting-indicator.ts";

export const piece = definePiece({
  name: "waiting-indicator",
  title: "Waiting indicator",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "waiting-indicator.css", module: "waiting-indicator.ts" },
  params: [
    {
      kind: "number",
      id: "delayMs",
      label: "Delay",
      group: "Time",
      description: "How long a wait has to last before it shows itself, so that what is quick never flickers.",
      drives: { option: "delayMs" },
      default: defaults.delayMs,
      min: 0,
      max: 2000,
      step: 100,
      unit: "ms",
    },
    {
      kind: "number",
      id: "leastMs",
      label: "Least time shown",
      group: "Time",
      description: "Once it shows, it stays at least this long before it lands, so that it is never gone as soon as it is seen.",
      drives: { option: "leastMs" },
      default: defaults.leastMs,
      min: 0,
      max: 2000,
      step: 100,
      unit: "ms",
    },
    {
      kind: "number",
      id: "usualMs",
      label: "Usual time",
      group: "Time",
      description: "How long a wait usually lasts. Past it the line says that it takes longer, and the blade lands under those words. Nought: never.",
      drives: { option: "usualMs" },
      default: defaults.usualMs,
      min: 0,
      max: 30000,
      step: 500,
      unit: "ms",
    },
  ],
  presets: [],
  markup: (root) => html`<span ${root}>${waitingInside()}</span>`,
});
