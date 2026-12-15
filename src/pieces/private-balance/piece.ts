import { definePiece, html } from "../../core/index.ts";
import { defaults } from "./private-balance.ts";

const LABEL = "Balance";
/** As many at every width and for every amount: they tell nothing of how long it is. */
const BLADES = Array.from({ length: 14 });

// The amount is nowhere in the markup, and there is no attribute for it: whoever could read the page's source could read that too.
export const piece = definePiece({
  name: "private-balance",
  title: "Private balance",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "private-balance.css", module: "private-balance.ts" },
  params: [
    {
      kind: "spring",
      id: "opening",
      label: "Opening",
      group: "Movement",
      description: "How fast the figures settle, from the first to the last. They go back faster than they come.",
      drives: { option: "opening" },
      default: defaults.opening,
    },
  ],
  presets: [
    { id: "house", title: "House", values: {} },
    { id: "slow", title: "Slow", values: { opening: { stiffness: 40, zeta: 1 } } },
  ],
  markup: (root) => html`<div ${root} data-xpui-sample="true" role="group" aria-label="${LABEL}">
  <div class="xpui-private-balance__block">
    <div class="xpui-private-balance__line" aria-hidden="true"><span class="xpui-private-balance__light"></span><span class="xpui-private-balance__blades">${BLADES.map(() => html`<span class="xpui-private-balance__blade"></span>`)}</span><span class="xpui-private-balance__figure"></span></div>
    <div class="xpui-private-balance__top">
      <span class="xpui-private-balance__label" aria-hidden="true">${LABEL}</span>
      <button class="xpui-private-balance__show" type="button" aria-pressed="false">
        <span class="xpui-private-balance__word" data-xpui-when="rest held open tap none">Show</span>
        <span class="xpui-private-balance__word" data-xpui-when="kept">Hide</span>
      </button>
    </div>
    <button class="xpui-private-balance__hold" type="button">
      <span class="xpui-private-balance__word" data-xpui-when="rest held">Hold to see it</span>
      <span class="xpui-private-balance__word" data-xpui-when="open">Let go to hide it</span>
      <span class="xpui-private-balance__word" data-xpui-when="tap">Keep holding to see it</span>
      <span class="xpui-private-balance__word" data-xpui-when="kept">Shown until you hide it</span>
      <span class="xpui-private-balance__word" data-xpui-when="none">Nothing to show yet</span>
    </button>
    <p class="xpui-private-balance__off">Turn on JavaScript to see it</p>
  </div>
  <span class="xpui-private-balance__state">${LABEL}, <span class="xpui-private-balance__says">hidden</span></span>
  <span class="xpui-private-balance__said" role="status"></span>
</div>`,
});
