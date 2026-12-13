import { html, type Html } from "../../core/index.ts";

/** The keys of a combination, in the order they are pressed. One key alone is a list of one. */
export const keyCaps = (keys: readonly string[]): Html => html`${keys.map((key, i) => html`${i > 0 ? " " : ""}<kbd class="xpui-key-cap__key">${key}</kbd>`)}`;
