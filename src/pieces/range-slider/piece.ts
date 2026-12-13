import { definePiece, html } from "../../core/index.ts";
import { defaults } from "./range-slider.ts";

export const piece = definePiece({
  name: "range-slider",
  title: "Range slider",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "range-slider.css", module: "range-slider.ts" },
  params: [
    {
      kind: "number", id: "to", label: "To", group: "Range",
      description: "Where the second handle starts.",
      drives: { attr: "data-xpui-to" },
      default: 60, min: 20, max: 100, step: 1,
    },
    {
      kind: "number", id: "minGap", label: "Minimum gap", group: "Range",
      description: "How close the handles can get. Drag one towards the other to try it.",
      drives: { option: "minGap" },
      default: defaults.minGap, min: 0, max: 20, step: 1,
    },
  ],
  presets: [
    { id: "close", title: "Close together", values: { to: 24 } },
    { id: "wide", title: "Wide apart", values: { to: 90, minGap: 20 } },
  ],
  markup: (root, { to, minGap }) => html`<div ${root}>
    <label class="xpui-range-slider__field"><span>From</span><input type="range" name="from" min="0" max="100" step="1" value="${Math.min(20, to - minGap)}"></label>
    <label class="xpui-range-slider__field"><span>To</span><input type="range" name="to" min="0" max="100" step="1" value="${to}"></label>
    <div class="xpui-range-slider__face" aria-hidden="true">
      <span class="xpui-range-slider__number"><span class="xpui-range-slider__line"><span class="xpui-range-slider__digits"></span></span></span>
      <span class="xpui-range-slider__number"><span class="xpui-range-slider__line"><span class="xpui-range-slider__digits"></span></span></span>
      <div class="xpui-range-slider__bar">
        <div class="xpui-range-slider__window"><div class="xpui-range-slider__band"><span class="xpui-range-slider__light"></span></div></div>
        <span class="xpui-range-slider__handle"></span><span class="xpui-range-slider__handle"></span>
      </div>
    </div>
  </div>`,
});
