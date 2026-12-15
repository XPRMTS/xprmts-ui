import { attributes, html, type Html } from "../../core/index.ts";
import { fieldInside } from "../form-field/markup.ts";
import { atEnd } from "../text-input/markup.ts";

/** "new" has rules that tick off, "current" is for someone who knows the password and has none. */
export type PasswordKind = "new" | "current";

export interface RuleMarkup {
  /** Which test the script runs. The password itself is never written anywhere: only whether this rule is met. */
  readonly id: "length" | "case" | "number";
  readonly min?: number;
  /** What it asks for, and what to do when it is not met. */
  readonly words: string;
  readonly fix: string;
}

export const rulesFor = (min: number): readonly RuleMarkup[] => [
  { id: "length", min, words: `At least ${min} characters`, fix: `Make it ${min} characters or more.` },
  { id: "case", words: "A small and a capital letter", fix: "Add a small and a capital letter." },
  { id: "number", words: "A number", fix: "Add a number." },
];

export interface PasswordMarkup {
  /** Once on a page. */
  readonly id: string;
  readonly kind?: PasswordKind;
  readonly label?: string;
  readonly help?: string;
  readonly min?: number;
  readonly name?: string;
}

const tick = html`<svg class="xpui-password-field__tick" viewBox="0 0 16 16" aria-hidden="true"><path pathLength="1" d="M3.4 8.4l3 3 6.2-6.6"/></svg>`;

/** The inside of the piece: our field with Show and Hide in it, and for a new password the rules below it. */
export function passwordInside({ id, kind = "new", label, help, min = 12, name = "password" }: PasswordMarkup): Html {
  const rules = kind === "new" ? rulesFor(min) : [];
  const field = fieldInside({
    id,
    label: label ?? (kind === "new" ? "New password" : "Password"),
    help: help ?? (kind === "new" ? "Use a few words you will remember." : "Passwords are case sensitive."),
    live: true,
    missing: "Enter your password.",
    wrong: "Follow the rules below.",
    control: (tie) =>
      html`<input ${tie} ${attributes({
        type: "password",
        name,
        autocomplete: kind === "new" ? "new-password" : "current-password",
        ...(kind === "new" && { passwordrules: `minlength: ${min}; required: lower; required: upper; required: digit;` }),
        autocapitalize: "none",
        autocorrect: "off",
        spellcheck: "false",
      })}>${atEnd({
        className: "xpui-password-field__show",
        label: html`<span class="xpui-password-field__words"><span>Show</span><span>Hide</span></span>`,
        extra: { "aria-label": "Show password", "aria-controls": id },
      })}`,
  });
  return html`<div class="xpui-form-field">${field}</div>${
    rules.length === 0
      ? ""
      : html`<div class="xpui-password-field__rules"><span class="xpui-password-field__steps" aria-hidden="true">${rules.map(() => html`<span></span>`)}</span><ul class="xpui-password-field__list" aria-label="Your password needs">${rules.map(
          ({ id: rule, min: least, words, fix }) =>
            html`<li ${attributes({ "data-xpui-rule": rule, "data-xpui-fix": fix, ...(least !== undefined && { "data-xpui-min": String(least) }) })}><span class="xpui-password-field__mark">${tick}</span><span>${words}</span><span class="xpui-password-field__sr"></span></li>`,
        )}</ul><p class="xpui-password-field__sr" role="status"></p></div>`
  }`;
}
