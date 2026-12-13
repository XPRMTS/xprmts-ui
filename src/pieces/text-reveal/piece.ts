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
    <h2 class="xpui-text-reveal__title" data-xpui-ink><span><span>After</span></span><span><span>image</span></span></h2>
    <p class="xpui-text-reveal__text" data-xpui-ink>What the eye keeps when the light is gone.</p>
  </div>
  <div class="xpui-text-reveal__transport">
  ${buttonMarkup({ label: "Replay", className: "xpui-text-reveal__again", kind: "quiet" })}
  <input type="range" min="0" max="100" value="100" aria-label="Reveal position">
  </div>
</div>`,
});
