import { html, type Html } from "./html.ts";

/** Its size, in px without the unit. The mark is drawn on a grid of 16, so only 16, 24, 32 and 48 stay sharp. */
const size = "var(--xpui-sign, 16)";
/** The corner follows the page's setting, up to 5 on the grid. The mark never changes. */
const corner = `calc(clamp(0px, var(--xpui-radius) / 3, 5px) * ${size} / 16)`;
/** In the middle of the first line, also where the sentence beside it goes on for three. */
const line = `align-self: flex-start; margin-block-start: calc((1lh - ${size} * 1px) / 2)`;
const style = `flex: none; width: calc(${size} * 1px); height: calc(${size} * 1px); border-radius: ${corner}; ${line}`;

/**
 * "Needs attention": the whole block with the mark cut out of it, so what is behind it shows through. The one drawing for
 * every piece. Put it in front of the words that say what is wrong, in a flex row with a gap of 7px: a screen reader skips it,
 * so alone it says nothing. It takes the colour and the line height of the words; give it a `color` of its own where only the
 * sign is in `--xpui-trouble`. For a larger one set `--xpui-sign: 24` on it or around it.
 */
export const needsAttention = (): Html =>
  html`<svg class="xpui-sign" viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true" style="${style}"><path fill-rule="evenodd" d="M0 0h16v16H0zM7 3v6h2V3zM7 11v2h2v-2z"/></svg>`;
