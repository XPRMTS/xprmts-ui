import { html, type Html } from "../../core/index.ts";

/**
 * What stands inside the root: the one layer that carries the tile and moves. Nothing else is in there, and nothing is said:
 * the root is `aria-hidden`, takes no pointer and no focus.
 */
export const grainLayer = (): Html => html`<span class="xpui-film-grain__layer"></span>`;

/**
 * The library's start page card shows the grain on a split stage: the plain ground on one side of a cut, the same ground with the
 * grain on the other. The root is the stage, so it never covers the page it stands on.
 */
export const grainStage = (): Html => html`<span class="xpui-film-grain__plain"></span><span class="xpui-film-grain__film">${grainLayer()}</span>`;
