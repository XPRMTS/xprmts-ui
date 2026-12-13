import { attributes, html, type Html } from "../../core/index.ts";

/**
 * One line that can change. Give it everything it may come to say, the first of them now: it is as wide as the longest. In a
 * button, put `heard()` behind that button: a screen reader hears no change inside one.
 */
export const changingLine = (lines: readonly string[], isHeard = true): Html =>
  html`<span class="xpui-changing-label__line"><span ${attributes({ class: "xpui-changing-label__word", ...(isHeard && { role: "status" }) })}>${lines[0]!}</span> <span class="xpui-changing-label__sizer" aria-hidden="true">${lines.map((line) => html`<span>${line}</span> `)}</span></span>`;

export const heard = (): Html => html`<span class="xpui-changing-label__said" role="status"></span>`;
