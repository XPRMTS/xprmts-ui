import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { fieldMarkup } from "../form-field/markup.ts";
import { rollingMarkup } from "../rolling-number/markup.ts";
import { decimalsOf, format } from "./numbers.ts";

export interface NumberFieldMarkup {
  /** The control's `id`, once on a page. */
  readonly id: string;
  readonly label: string;
  /** What the form calls the number. It sends the plain number, with a point and nothing else, whatever the page's language. */
  readonly name: string;
  readonly value: number;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  /** After the number, in the field: "cm", "kg", "%". */
  readonly unit?: string;
  /** The page's language, for how the number is written in the field. */
  readonly lang?: string;
  readonly help?: string;
  readonly optional?: boolean;
}

const sign = (path: string): Html => html`<svg class="xpui-button__icon" viewBox="0 0 16 16" aria-hidden="true"><path d="${path}"/></svg>`;

/** The field: its label, the field with the number, its unit and its two buttons, and the line for a mistake. */
export const numberFieldInside = ({ id, label, name, value, min = -Infinity, max = Infinity, step = 1, unit = "", lang, help, optional }: NumberFieldMarkup): Html =>
  fieldMarkup({
    id,
    label,
    ...(help && { help }),
    ...(optional && { optional }),
    missing: "Enter a number.",
    control: (tie) =>
      html`<input ${tie} ${attributes({ type: "text", inputmode: "decimal", name, value: String(value), autocomplete: "off", autocapitalize: "none", spellcheck: "false", role: "spinbutton", "aria-valuenow": String(value), ...(Number.isFinite(min) && { "aria-valuemin": String(min) }), ...(Number.isFinite(max) && { "aria-valuemax": String(max) }) })}><span class="xpui-number-field__roll" aria-hidden="true">${rollingMarkup(format(value, decimalsOf(step, min), lang))}</span>${
        unit ? html`<span class="xpui-number-field__unit" aria-hidden="true">${unit}</span>` : ""
      }${buttonMarkup({ label: sign("M3.5 8h9"), kind: "quiet", size: "small", icon: "only", className: "xpui-number-field__less xpui-number-field__step", extra: { "aria-label": "Less", "aria-controls": id } })}${buttonMarkup({
        label: sign("M3.5 8h9M8 3.5v9"),
        kind: "quiet",
        size: "small",
        icon: "only",
        className: "xpui-number-field__more xpui-number-field__step",
        extra: { "aria-label": "More", "aria-controls": id },
      })}`,
  });

/** What the root says about the limits, for the script: leave out what has none. */
export const rangeAttributes = ({ min, max, step = 1 }: Pick<NumberFieldMarkup, "min" | "max" | "step">): Html =>
  attributes({ "data-xpui-step": String(step), ...(min !== undefined && { "data-xpui-min": String(min) }), ...(max !== undefined && { "data-xpui-max": String(max) }) });
