import { html, type Html } from "../../core/index.ts";

/** What stands in it: the number, as you want it read. The script makes the digits from it. */
export const rollingInside = (number: string): Html => html`<span class="xpui-rolling-number__said" role="status">${number}</span>`;

/** A rolling number inside another piece, which mounts it. */
export const rollingMarkup = (number: string): Html => html`<span class="xpui-rolling-number">${rollingInside(number)}</span>`;
