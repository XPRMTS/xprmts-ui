import { definePiece, html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { copyInside } from "../copy-button/markup.ts";
import { textInputInside } from "../text-input/markup.ts";

const initial = "#2b45e8"; // library accent before the page has its own say
const wrong = "Use hex, like #1a2b3c or #abc.";
const dropper = buttonMarkup({
  label: html`<svg class="xpui-button__icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M6.5 5.5l4 4M8 7l3.8-3.8a1.41 1.41 0 0 1 2 2L10 9M7 6L2.8 10.2 2 14l3.8-.8L10 9"/></svg>`,
  icon: "only", kind: "quiet", size: "small", slice: "none", className: "xpui-colour-picker__drop",
  extra: { "aria-label": "Pick a color from the screen", hidden: "" },
});

export const piece = definePiece({
  name: "colour-picker",
  title: "Color picker",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "colour-picker.css", module: "colour-picker.ts" },
  uses: ["button", "copy-button", "form-field", "text-input"],
  params: [],
  markup: (root) => html`<div ${root}>
    <div class="xpui-colour-picker__fan">
      <canvas class="xpui-colour-picker__paper" aria-hidden="true"></canvas>
      <span class="xpui-colour-picker__sample" aria-hidden="true"><span>Aa</span><span>Aa</span></span>
      <input type="range" min="0" max="360" value="232" aria-label="Hue">
      <input type="range" min="0" max="100" value="80" aria-label="Strength">
      <input type="range" min="0" max="100" value="54" aria-label="Lightness" aria-orientation="vertical">
      <span class="xpui-colour-picker__ground" aria-hidden="true"></span>
    </div>
    <div class="xpui-colour-picker__code">
      <div class="xpui-text-input"><div class="xpui-form-field">${textInputInside({
        id: "xpui-hex", label: "Hex color", name: "colour", value: initial, help: "", missing: wrong, wrong,
      })}</div></div>
      <span class="xpui-colour-picker__result" aria-hidden="true">
        <span class="xpui-colour-picker__number"></span><span class="xpui-colour-picker__words"><span class="xpui-colour-picker__reads">readable</span><span class="xpui-colour-picker__fails">too pale</span></span>
        <span class="xpui-colour-picker__wrong">Like #1a2b3c</span>
      </span>
      <div class="xpui-colour-picker__tools">
        ${dropper}
        <span class="xpui-copy-button">${copyInside({ text: initial, label: "Copy hex color", only: true })}</span>
      </div>
    </div>
    <span class="xpui-colour-picker__said" role="status"></span>
  </div>`,
});
