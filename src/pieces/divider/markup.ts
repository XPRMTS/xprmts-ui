import { html, type Html } from "../../core/index.ts";

/** What stands inside a divider with a word. The one without is an `hr`, which holds nothing. */
export const dividerWord = (word: string): Html => html`<span class="xpui-divider__word">${word}</span>`;
