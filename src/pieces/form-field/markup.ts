import { attributes, html, type Html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";

export interface FieldMarkup {
  /** The control's `id`, once on a page. The label and the two lines below are tied to it. */
  readonly id: string;
  readonly label: string;
  readonly optional?: boolean;
  readonly help?: string;
  /** Our sentences for the browser's own checks: nothing is there, or what is there can't be right. */
  readonly missing?: string;
  readonly wrong?: string;
  /** The control, with the attributes it is given: `(tie) => html`<input ${tie} type="email">``. A button may lie in it as well. */
  readonly control: (tie: Html) => Html;
}

/** The inside of a field, for the piece itself and for the pieces that have fields in them. */
export const fieldInside = ({ id, label, optional = false, help, missing, wrong, control }: FieldMarkup): Html =>
  html`<span class="xpui-form-field__top"><label class="xpui-form-field__label" for="${id}">${label}</label>${
    optional ? html`<span class="xpui-form-field__optional">Optional</span>` : ""
  }</span><span class="xpui-form-field__box">${control(
    attributes({
      class: "xpui-form-field__control",
      id,
      ...(!optional && { required: "" }),
      ...(help && { "aria-describedby": `${id}-help` }),
      ...(missing && { "data-xpui-missing": missing }),
      ...(wrong && { "data-xpui-wrong": wrong }),
    }),
  )}</span><span class="xpui-form-field__below">${
    help ? html`<span class="xpui-form-field__line xpui-form-field__help"><span id="${`${id}-help`}">${help}</span></span>` : ""
  }<span class="xpui-form-field__line xpui-form-field__wrong" aria-live="polite"><span>${needsAttention()}<span class="xpui-form-field__says" id="${`${id}-wrong`}"></span></span></span></span>`;

export const fieldMarkup = (field: FieldMarkup): Html => html`<div class="xpui-form-field">${fieldInside(field)}</div>`;
