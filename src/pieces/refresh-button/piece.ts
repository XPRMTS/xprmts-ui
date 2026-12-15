import { definePiece, html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";
import { buttonMarkup } from "../button/markup.ts";
import { defaults, FAILURE } from "./refresh-button.ts";
import { strokeAt } from "./stroke.ts";

// One stroke: a circle with a head. When the work is done it straightens into the tick.
const arrow = html`<svg class="xpui-button__icon xpui-refresh-button__arrow" viewBox="0 0 16 16" aria-hidden="true"><path class="xpui-refresh-button__stroke" d="${strokeAt(0)}"/></svg>`;

const button = buttonMarkup({
  kind: "quiet",
  slice: "none",
  className: "xpui-refresh-button__button",
  extra: { "aria-label": "Refresh", disabled: "" },
  label: html`${arrow}<span class="xpui-refresh-button__words" aria-hidden="true" data-xpui-word="ready">
    <span class="xpui-refresh-button__ready">Refresh</span>
    <span class="xpui-refresh-button__working">Checking</span>
    <span class="xpui-refresh-button__failed">Try again</span>
    <span class="xpui-refresh-button__room">Updated</span>
    <span class="xpui-refresh-button__result" dir="auto"></span>
  </span>`,
});

export const piece = definePiece({
  name: "refresh-button",
  title: "Refresh button",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "refresh-button.css", module: "refresh-button.ts" },
  uses: ["button"],
  params: [{
    kind: "number",
    id: "holdMs",
    label: "Result stays",
    group: "State",
    description: "How long the result stays before the button says Refresh again.",
    drives: { option: "holdMs" },
    default: defaults.holdMs,
    min: 600,
    max: 5000,
    step: 100,
    unit: "ms",
  }],
  markup: (root) => html`<span ${root}>${button}
    <span class="xpui-refresh-button__error" aria-hidden="true">${needsAttention()}<span class="xpui-refresh-button__reason">${FAILURE}</span></span>
    <span class="xpui-refresh-button__said" role="status"></span>
  </span>`,
});
