import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { fieldMarkup } from "../form-field/markup.ts";

export interface SignInWords {
  readonly title: string;
  readonly button: string;
  /** Goes in front of the ids, so that two forms can stand on one page. */
  readonly id?: string;
}

/** The inside of the form: two of our fields and our button. The names and `autocomplete` are what password managers look for. */
export const signInInside = ({ title, button, id = "xpui-sign-in" }: SignInWords): Html =>
  html`<h2 class="xpui-sign-in-form__title">${title}</h2>${fieldMarkup({
    id: `${id}-email`,
    label: "Email",
    missing: "Enter your email address.",
    wrong: "Add the part after the @.",
    control: (tie) => html`<input ${tie} ${attributes({ type: "email", name: "email", autocomplete: "username", autocapitalize: "none", spellcheck: "false" })}>`,
  })}${fieldMarkup({
    id: `${id}-password`,
    label: "Password",
    missing: "Enter your password.",
    control: (tie) =>
      html`<input ${tie} ${attributes({ type: "password", name: "password", autocomplete: "current-password", autocapitalize: "none", spellcheck: "false" })}>${buttonMarkup({
        kind: "quiet",
        size: "small",
        className: "xpui-sign-in-form__show",
        label: html`<span class="xpui-sign-in-form__words"><span>Show</span><span>Hide</span></span>`,
        extra: { "aria-label": "Show password", "aria-controls": `${id}-password` },
      })}`,
  })}${buttonMarkup({ label: button, working: "Signing in", done: "Signed in", className: "xpui-sign-in-form__send", extra: { type: "submit", "data-xpui-wide": "true" } })}`;
