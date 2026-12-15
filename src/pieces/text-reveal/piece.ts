import { definePiece, html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";

export const piece = definePiece({
  name: "text-reveal",
  title: "Text reveal",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "text-reveal.css", module: "text-reveal.ts" },
  uses: ["button"],
  params: [],
  markup: (root) => html`<div ${root} data-xpui-sample="true">
  <div class="xpui-text-reveal__page">
    <svg class="xpui-text-reveal__eye" viewBox="0 0 96 80" aria-hidden="true" fill="currentColor">
      <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="4">
        <path d="M5 40Q48 -14 91 40Q48 94 5 40Z" stroke-linejoin="round"/>
        <path d="M21 14Q48 -6 75 14M21 66Q48 86 75 66" stroke-width="3"/>
      </g>
      <path fill-rule="evenodd" d="M48 20a20 20 0 1 0 0 40a20 20 0 1 0 0-40M48 26Q49 39 62 40Q49 41 48 54Q47 41 34 40Q47 39 48 26Z"/>
    </svg>
    <h2 class="xpui-text-reveal__title" data-xpui-ink><span><span>After</span></span><span><span>image</span></span></h2>
    <p class="xpui-text-reveal__text" data-xpui-ink>What the eye keeps when the light is gone.</p>
  </div>
  <div class="xpui-text-reveal__transport">
  ${buttonMarkup({ label: "Replay", className: "xpui-text-reveal__again", kind: "quiet" })}
  <input type="range" min="0" max="100" value="100" aria-label="Reveal position">
  </div>
</div>`,
});
