import { html, type Html } from "../../core/index.ts";
import { chevronDown, icon } from "../../icons/index.ts";

/** Give each set that opens one at a time its own name on the page. */
export function accordionMarkup(root: Html, rows: readonly (readonly [string, string | Html])[], name?: string): Html {
  return html`<div ${root}>${rows.map(([question, answer], i) => html`
    <details class="xpui-accordion__row" ${name ? html`name="${name}"` : ""}>
      <summary><span>${question}</span>${icon(chevronDown)}</summary>
      <div class="xpui-accordion__panel" id="xpui-answer-${i + 1}"><div class="xpui-accordion__words">${answer}</div></div>
    </details>`)}
  </div>`;
}
