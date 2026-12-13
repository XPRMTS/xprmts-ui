import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { fieldMarkup } from "../form-field/markup.ts";

export interface SearchableMarkup {
  /** The text field's `id`, once on a page. The list and the lines under it are named from it. */
  readonly id: string;
  /** What the form sends: the value of the chosen row. */
  readonly name: string;
  readonly label: string;
  readonly optional?: boolean;
  readonly help?: string;
  /** What the empty field says. */
  readonly placeholder: string;
  /** The words of the rows: each one is its own value. */
  readonly options: readonly string[];
  readonly chosen?: string;
  /** "No paper called": the sentence for nothing found, which goes on with the words that were typed. */
  readonly nothing: string;
  /** The next step beside it. */
  readonly again: string;
  readonly missing: string;
  /** Open from the start, on this side of the field, in a place of its own. */
  readonly stands?: "below" | "above" | undefined;
}

/** It opens the list, and closes it again. A screen reader has the field itself for that. */
const arrow = html`<span class="xpui-searchable-select__arrow" aria-hidden="true"><svg class="xpui-searchable-select__chevron" viewBox="0 0 16 16"><path d="M4 6.2l4 4 4-4"/></svg></span>`;
const check = html`<svg class="xpui-searchable-select__check" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.4 8.4l3 3 6.2-6.6"/></svg>`;

/**
 * The inside of the piece, round `fieldMarkup`: a text field that is the combobox, and the list that comes with it. The list is
 * outside the field's own block, so the panel can hang from it. Give every row a word of its own.
 */
export function searchableTag(root: Html, { id, name, label, optional = false, help, placeholder, options, chosen, nothing, again, missing, stands }: SearchableMarkup): Html {
  const field = fieldMarkup({
    id,
    label,
    optional,
    ...(help && { help }),
    control: () => html`<span class="xpui-searchable-select__box xpui-corner"><input class="xpui-searchable-select__input" ${attributes({
      id,
      type: "text",
      role: "combobox",
      autocomplete: "off",
      autocapitalize: "none",
      autocorrect: "off",
      spellcheck: "false",
      "aria-autocomplete": "list",
      "aria-haspopup": "listbox",
      "aria-expanded": String(stands !== undefined),
      "aria-controls": `${id}-list`,
      enterkeyhint: "go",
      placeholder,
      value: chosen ?? "",
      "data-xpui-missing": missing,
      ...(optional && { "data-xpui-optional": "true" }),
      ...(help && { "aria-describedby": `${id}-help` }),
    })}>${arrow}<input class="xpui-searchable-select__value" ${attributes({ type: "hidden", name, value: chosen ?? "" })}></span>`,
  });
  const rows = options.map(
    (option, i) =>
      html`<div class="xpui-searchable-select__option" ${attributes({ id: `${id}-o${i}`, role: "option", "data-xpui-value": option, ...(option === chosen && { "aria-selected": "true" }) })}><span class="xpui-searchable-select__row"><span class="xpui-searchable-select__label">${option}</span>${check}</span></div>`,
  );
  const panel = attributes({ class: "xpui-searchable-select__panel", id: `${id}-panel`, ...(!stands && { popover: "manual" }) });
  return html`<div ${root} ${stands ? attributes({ "data-xpui-at": stands }) : ""}>${field}<div ${panel}><div class="xpui-searchable-select__list" data-xpui-scroll tabindex="-1"><div class="xpui-searchable-select__content"><div class="xpui-searchable-select__rows" id="${id}-list" role="listbox" aria-label="${label}">${rows}</div><div class="xpui-searchable-select__empty" hidden><span class="xpui-searchable-select__nothing" data-xpui-says="${nothing}"></span>${buttonMarkup({ label: again, kind: "quiet", size: "small", slice: "none", className: "xpui-searchable-select__again", extra: { type: "button", tabindex: "-1" } })}</div></div><span class="xpui-searchable-select__mark" aria-hidden="true"></span></div></div><span class="xpui-searchable-select__said" role="status"></span></div>`;
}
