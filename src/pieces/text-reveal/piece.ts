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
    <h2 class="xpui-text-reveal__title" data-xpui-ink>Setting type</h2>
    <p class="xpui-text-reveal__text" data-xpui-ink>We set each line by hand. If the last word falls short of the margin, we slip a little more space between the words. Then we lock the page in a frame and pull a proof.</p>
  </div>
  ${buttonMarkup({ label: "Again", className: "xpui-text-reveal__again" })}
</div>`,
});
