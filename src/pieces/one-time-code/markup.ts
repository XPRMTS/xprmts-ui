import { attributes, html, type Html } from "../../core/index.ts";
import { fieldMarkup } from "../form-field/markup.ts";

export interface CodeMarkup {
  /** The field's `id`, once on a page. */
  readonly id: string;
  /** What the form sends the code under. */
  readonly name: string;
  readonly label: string;
  readonly help?: string;
  /** How many places: 4 to 8. */
  readonly places: number;
  /** Digits, or digits and letters. */
  readonly kind: "digits" | "letters";
  /** The word that stands where the places were, once the page has said the code is right. */
  readonly accepted: string;
  readonly missing?: string;
  readonly wrong?: string;
}

/**
 * The inside of the piece: our field's label and sentences round one box with one browser text field in it. The places are
 * drawn by the box, and the letters of the field are spaced to stand in them. A screen reader meets one field.
 */
export const codeInside = ({ id, name, label, help, places, kind, accepted, missing, wrong }: CodeMarkup): Html => {
  const isDigits = kind === "digits";
  return fieldMarkup({
    id,
    label,
    ...(help && { help }),
    control: () => html`<span class="xpui-one-time-code__box xpui-corner"><input class="xpui-one-time-code__input" ${attributes({
      id,
      name,
      type: "text",
      autocomplete: "one-time-code",
      inputmode: isDigits ? "numeric" : "text",
      pattern: isDigits ? `[0-9]{${places}}` : `[A-Za-z0-9]{${places}}`,
      required: "",
      "data-xpui-places": String(places),
      "data-xpui-takes": kind,
      autocapitalize: "characters",
      autocorrect: "off",
      spellcheck: "false",
      enterkeyhint: "done",
      ...(help && { "aria-describedby": `${id}-help` }),
      ...(missing && { "data-xpui-missing": missing }),
      ...(wrong && { "data-xpui-wrong": wrong }),
    })}><span class="xpui-one-time-code__cells" aria-hidden="true"></span><span class="xpui-one-time-code__cursor" aria-hidden="true"></span><span class="xpui-one-time-code__word" aria-hidden="true">${accepted}</span><span class="xpui-one-time-code__said" role="status"></span></span>`,
  });
};
