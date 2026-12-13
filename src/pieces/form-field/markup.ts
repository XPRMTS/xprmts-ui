import { attributes, html, type Html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";

export interface FieldMarkup {
  /** The control's `id`, once on a page. The label and the two lines below are tied to it. */
  readonly id: string;
  readonly label: string;
  readonly optional?: boolean;
  readonly help?: string;
  /**
   * The help changes while someone is in the field, such as "12 results" or "Caps lock is on": a screen reader hears it each
   * time. It may be empty, and its line keeps its room. Write into `#<id>-help`, and only when the words are others.
   */
  readonly live?: boolean;
  /** Our sentences for the browser's own checks: nothing is there, or what is there can't be right. */
  readonly missing?: string;
  readonly wrong?: string;
  /** The control, with the attributes it is given: `(tie) => html`<input ${tie} type="text">``. A button may lie in it as well. */
  readonly control: (tie: Html) => Html;
}

/**
 * An email address, with its keyboard, autofill and check, as `type="text"`: for `type="email"` no browser says where the caret
 * is, and the edge could not go with it. Add `name` and `autocomplete` yourself. It takes what `type="email"` takes, and before
 * the @ none of the signs that stand between and around addresses in a list. The round brackets need their backslash: without it
 * newer browsers read no pattern at all, and let everything pass.
 */
export const emailInput = { type: "text", inputmode: "email", pattern: String.raw`\s*[^\s@,;:\(\)<>"]+@[\p{L}\p{N}\-]+(\.[\p{L}\p{N}\-]+)*\s*`, autocapitalize: "none", autocorrect: "off", spellcheck: "false" } as const;

/** The inside of a field, for the piece itself and for the pieces that have fields in them. */
export const fieldInside = ({ id, label, optional = false, help = "", live = false, missing, wrong, control }: FieldMarkup): Html =>
  html`<span class="xpui-form-field__top"><label class="xpui-form-field__label" for="${id}">${label}</label>${
    optional ? html`<span class="xpui-form-field__optional">Optional</span>` : ""
  }</span><span class="xpui-form-field__box">${control(
    attributes({
      class: "xpui-form-field__control",
      id,
      ...(!optional && { required: "" }),
      ...((help || live) && { "aria-describedby": `${id}-help` }),
      ...(missing && { "data-xpui-missing": missing }),
      ...(wrong && { "data-xpui-wrong": wrong }),
    }),
  )}</span><span class="xpui-form-field__below">${
    help || live ? html`<span class="xpui-form-field__line xpui-form-field__help"><span ${attributes({ id: `${id}-help`, ...(live && { role: "status" }) })}>${help}</span></span>` : ""
  }<span class="xpui-form-field__line xpui-form-field__wrong" aria-live="polite"><span>${needsAttention()}<span class="xpui-form-field__says" id="${`${id}-wrong`}"></span></span></span></span>`;

export interface FieldShape {
  /** Small stands in one row with the small segmented switch. */
  readonly size?: "small" | "medium";
  /** Where the page has its own name beside it: then the label is there for a screen reader only. */
  readonly hidesLabel?: boolean;
}

/** What a small field, or one with a hidden label, has on its root: here, and on a select or a text input. */
export const fieldShape = ({ size, hidesLabel }: FieldShape): Readonly<Record<string, string>> => ({ ...(size === "small" && { "data-xpui-size": size }), ...(hidesLabel && { "data-xpui-label": "hidden" }) });

export const fieldMarkup = (field: FieldMarkup & FieldShape): Html => html`<div ${attributes({ class: "xpui-form-field", ...fieldShape(field) })}>${fieldInside(field)}</div>`;
