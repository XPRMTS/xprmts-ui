import { html, type Html } from "../../core/index.ts";

export function scrollAreaTag(root: Html, name: string, content: Html): Html {
  return html`<div ${root}>
    <div class="xpui-scroll-area__view" role="region" aria-label="${name}" tabindex="0">
      <div class="xpui-scroll-area__content">${content}</div>
    </div>
    ${["top", "bottom", "left", "right"].map(side => html`<span class="xpui-scroll-area__${side}" aria-hidden="true"></span>`)}
  </div>`;
}
