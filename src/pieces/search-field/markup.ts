import { attributes, html, type Html } from "../../core/index.ts";
import { fieldInside } from "../form-field/markup.ts";
import { atEnd, atStart } from "../text-input/markup.ts";

export interface SearchMarkup {
  /** Once on a page. */
  readonly id: string;
  readonly label?: string;
  /** Under the field until there is something to say about the results. */
  readonly help?: string;
  readonly name?: string;
  readonly placeholder?: string;
  readonly value?: string;
}

/** The glass: 20 by 20, on whole pixels, so that it stays sharp at 100% and at 200%. */
const glass = html`<svg class="xpui-search-field__glass" viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="9" r="6"/><path d="M13.5 13.5L17 17"/></svg>`;

/** The inside of the form: our field with the glass at its start and Clear at its end. The results are the page's own. */
export const searchInside = ({ id, label = "Find a file", help = "Looks in names only.", name = "q", placeholder, value }: SearchMarkup): Html =>
  html`<div class="xpui-form-field">${fieldInside({
    id,
    label,
    help,
    live: true,
    missing: "Type what to look for.",
    control: (tie) =>
      html`${atStart(glass)}<input ${tie} ${attributes({
        type: "search",
        name,
        enterkeyhint: "search",
        autocomplete: "off",
        autocapitalize: "none",
        autocorrect: "off",
        spellcheck: "false",
        ...(placeholder ? { placeholder } : {}),
        ...(value ? { value } : {}),
      })}>${atEnd({
        className: "xpui-search-field__clear",
        label: "Clear",
        extra: { "aria-label": "Clear search", "aria-controls": id, inert: "" },
      })}`,
  })}</div>`;
