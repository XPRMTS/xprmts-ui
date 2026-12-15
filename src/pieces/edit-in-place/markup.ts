import { attributes, html, type Html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";

export interface EditInPlaceMarkup {
  /** The field's `id`, once on a page. */
  readonly id: string;
  /** What a screen reader calls the field: "Title". */
  readonly label: string;
  readonly words: string;
  /** A heading, or small text. */
  readonly kind: "heading" | "text";
}

/**
 * The words are a button, so that the keyboard reaches them; the field lies exactly over them and is not there until the words
 * are pressed. Without a script the words are only words.
 */
export const editInPlaceInside = ({ id, label, words, kind }: EditInPlaceMarkup): Html => {
  const button = html`<button ${attributes({ type: "button", class: "xpui-edit-in-place__words", "aria-description": "Press to change it" })}>${words}</button>`;
  return html`<div class="xpui-edit-in-place__frame">${
    kind === "heading" ? html`<h3 class="xpui-edit-in-place__line">${button}</h3>` : html`<p class="xpui-edit-in-place__line">${button}</p>`
  }<input ${attributes({ class: "xpui-edit-in-place__field", id, type: "text", hidden: "", autocomplete: "off", spellcheck: "false", "aria-label": label, "aria-describedby": `${id}-says` })}><span class="xpui-edit-in-place__mirror" aria-hidden="true"></span><span class="xpui-edit-in-place__says" id="${`${id}-says`}" role="status"><span class="xpui-edit-in-place__line-says">${needsAttention()}<span class="xpui-edit-in-place__words-says"></span></span></span></div>`;
};
