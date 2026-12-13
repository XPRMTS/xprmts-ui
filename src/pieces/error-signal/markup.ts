import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { emailInput, fieldMarkup } from "../form-field/markup.ts";

/** The inside of the form: two of our fields and our button. `id` goes in front of the ids, so that two forms can stand on one page. */
export const errorSignalInside = (id = "xpui-error-signal"): Html =>
  html`${fieldMarkup({
    id: `${id}-email`,
    label: "Email",
    missing: "Enter your email address.",
    wrong: "Write it like mia@studio.com.",
    control: (tie) => html`<input ${tie} ${attributes({ ...emailInput, name: "email", autocomplete: "email" })}>`,
  })}${fieldMarkup({
    id: `${id}-code`,
    label: "Code",
    missing: "Enter the four-digit code.",
    wrong: "The code has four digits, like 4826.",
    control: (tie) => html`<input ${tie} ${attributes({ type: "text", name: "code", inputmode: "numeric", pattern: "[0-9]{4}", maxlength: "4", autocomplete: "one-time-code", autocapitalize: "none", spellcheck: "false" })}>`,
  })}${buttonMarkup({ label: "Verify code", working: "Checking", done: "Verified", className: "xpui-error-signal__send", extra: { type: "submit", "data-xpui-wide": "true" } })}`;
