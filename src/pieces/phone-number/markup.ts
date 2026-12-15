import { attributes, html, type Html } from "../../core/index.ts";
import type { Country } from "./countries.ts";

export interface PhoneMarkup {
  /** Once on a page. */
  readonly id: string;
  /** The name under which a form sends the whole number: +14155550132. */
  readonly name: string;
  readonly country: Pick<Country, "name" | "code">;
  readonly label?: string;
  readonly missing?: string;
  /** The number as it is written at home. */
  readonly value?: string;
  readonly optional?: boolean;
}

/**
 * The inside of the piece: one surface. The country is the piece of colour at its start, the number goes on behind the cut, and the
 * list lies under both until the block opens.
 */
export function phoneInside({ id, name, country, label = "Phone number", missing = "Enter a phone number", value = "", optional = false }: PhoneMarkup): Html {
  const input = attributes({
    class: "xpui-phone-number__input",
    id,
    name,
    type: "tel",
    inputmode: "tel",
    autocomplete: "tel",
    "data-xpui-missing": missing,
    ...(value && { value }),
    ...(!optional && { required: "" }),
  });
  const find = attributes({
    class: "xpui-phone-number__search",
    type: "text",
    role: "combobox",
    "aria-label": "Country",
    "aria-autocomplete": "list",
    "aria-expanded": "false",
    "aria-controls": `${id}-countries`,
    autocomplete: "off",
    autocapitalize: "none",
    autocorrect: "off",
    spellcheck: "false",
    enterkeyhint: "done",
    placeholder: "Type a country",
    tabindex: "-1",
  });
  return html`<div class="xpui-phone-number__body" dir="ltr"><div class="xpui-phone-number__surface">
    <span class="xpui-phone-number__shade"></span><span class="xpui-phone-number__paper"></span>
    <div class="xpui-phone-number__face">
      <button class="xpui-phone-number__open" type="button" aria-haspopup="listbox" aria-expanded="false" aria-label="Country: ${country.name}, ${country.code}"></button>
      <div class="xpui-phone-number__window"><div class="xpui-phone-number__list" id="${id}-countries" role="listbox" aria-label="Countries"><span class="xpui-phone-number__near"></span><div class="xpui-phone-number__strip" role="none"></div></div></div>
      <div class="xpui-phone-number__slice"><span class="xpui-phone-number__country" aria-hidden="true">${country.name}</span><svg class="xpui-phone-number__sign" viewBox="0 0 12 8" aria-hidden="true"><path d="M2 2 6 6 10 2"/></svg><input ${find}><span class="xpui-phone-number__code" aria-hidden="true">${country.code}</span></div>
      <div class="xpui-phone-number__number">
        <label class="xpui-phone-number__label" for="${id}">${label}</label><span class="xpui-phone-number__says" id="${id}-wrong" aria-live="polite"></span>
        <span class="xpui-phone-number__empty" aria-hidden="true"></span><input ${input}>
      </div>
    </div>
  </div></div>`;
}
