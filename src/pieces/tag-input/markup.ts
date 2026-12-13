import { attributes, html, type Html } from "../../core/index.ts";
import { fieldMarkup } from "../form-field/markup.ts";

/** One tag: its word, and a real button that takes it away. */
export const tagMarkup = (word: string): Html =>
  html`<li class="xpui-tag-input__tag"><span class="xpui-tag-input__chip"><span class="xpui-tag-input__word">${word}</span><button class="xpui-tag-input__remove" type="button" aria-label="${`Remove ${word}`}"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg></button></span></li>`;

/** How many tags there was no room for on one line. Press it and the line starts with them. */
const countMarkup = html`<button class="xpui-tag-input__count" type="button" data-xpui-empty></button>`;

/** What the form sends for one tag. */
export const valueMarkup = (name: string, word: string): Html => html`<input class="xpui-tag-input__value" ${attributes({ type: "hidden", name, value: word })}>`;

export interface TagInputMarkup {
  /** The text field's `id`, once on a page. */
  readonly id: string;
  /** What the form sends: one value for every tag, under this name. */
  readonly name: string;
  readonly label: string;
  readonly help?: string;
  readonly placeholder?: string;
  readonly tags?: readonly string[];
}

/**
 * The inside of the piece: our field's label and sentences round one box that holds the tags and a text field. Only the box
 * is drawn as a field, and the browser's own text field in it has no edge of its own.
 */
export const tagInputInside = ({ id, name, label, help, placeholder = "Add a word", tags = [] }: TagInputMarkup): Html =>
  fieldMarkup({
    id,
    label,
    ...(help && { help }),
    control: () => html`<div class="xpui-tag-input__box xpui-corner"><div class="xpui-tag-input__row">${countMarkup}<ul class="xpui-tag-input__tags" role="list" aria-label="${`${label}, chosen`}">${tags.map(tagMarkup)}</ul>${countMarkup}<input class="xpui-tag-input__input" ${attributes({
      id,
      type: "text",
      autocomplete: "off",
      autocapitalize: "none",
      autocorrect: "off",
      spellcheck: "false",
      enterkeyhint: "enter",
      placeholder,
      ...(help && { "aria-describedby": `${id}-help` }),
    })}></div><span class="xpui-tag-input__values" data-xpui-name="${name}">${tags.map((word) => valueMarkup(name, word))}</span><span class="xpui-tag-input__said" role="status"></span><template class="xpui-tag-input__make">${tagMarkup("")}</template></div>`,
  });
