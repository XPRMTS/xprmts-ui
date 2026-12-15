import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { emailInput, fieldInside } from "../form-field/markup.ts";

export type TextKind = "text" | "email" | "number" | "phone" | "web";

/**
 * What each kind puts on the browser's own input. Every pattern is written so that browsers that read it with the `v` flag
 * take it too: there a round bracket or a dash in a class has a backslash. A number and an email are `type="text"` with their
 * own keyboard and check, because for `type="number"` and `type="email"` no browser says where the caret is.
 */
export const KINDS: Readonly<Record<TextKind, Readonly<Record<string, string>>>> = {
  text: { type: "text" },
  email: { ...emailInput, autocomplete: "email" },
  number: { type: "text", inputmode: "decimal", pattern: String.raw`\s*-?[0-9]+([.,][0-9]+)?\s*`, autocapitalize: "none", autocorrect: "off", spellcheck: "false", autocomplete: "off" },
  phone: { type: "tel", inputmode: "tel", pattern: String.raw`\s*\+?\(?[0-9][0-9\(\)\s.\-]{4,18}[0-9]\s*`, autocomplete: "tel" },
  web: { type: "url", inputmode: "url", autocapitalize: "none", autocorrect: "off", spellcheck: "false", autocomplete: "url" },
};

/** The words that go with a kind, so that a field of that kind says what to do about it. */
export const WORDS: Readonly<Record<TextKind, { readonly name: string; readonly label: string; readonly help: string; readonly missing: string; readonly wrong?: string }>> = {
  text: { name: "display-name", label: "Display name", help: "Shown next to what you write.", missing: "Enter a name." },
  email: { name: "email", label: "Email", help: "We only write about your order.", missing: "Enter your email address.", wrong: "Write it like name@example.com." },
  number: { name: "quantity", label: "Quantity", help: "Whole numbers, or with a decimal point.", missing: "Enter a number.", wrong: "Use digits only, like 12 or 3.5." },
  phone: { name: "phone", label: "Phone number", help: "Only used if there is a problem with delivery.", missing: "Enter a phone number.", wrong: "Use digits, spaces and a +, like +1 555 0100." },
  web: { name: "website", label: "Website", help: "Where people can find you.", missing: "Enter a web address.", wrong: "Start with https://, like https://example.com." },
};

/** What a read-only or switched-off field shows, so that the page has something to read. */
export const SAMPLES: Readonly<Record<TextKind, string>> = { text: "Night shift", email: "name@example.com", number: "12", phone: "+1 555 0100", web: "https://example.com" };

export interface TextInputMarkup {
  /** Once on a page. The label and the two lines below are tied to it. */
  readonly id: string;
  readonly kind?: TextKind;
  readonly name?: string;
  readonly label?: string;
  readonly help?: string;
  readonly missing?: string;
  readonly wrong?: string;
  readonly optional?: boolean;
  readonly readonly?: boolean;
  readonly disabled?: boolean;
  readonly value?: string;
  readonly placeholder?: string;
}

/** The inside of a text input: our form field round the browser's own `input`. */
export function textInputInside({ id, kind = "text", name, label, help, missing, wrong, optional = false, readonly, disabled, value, placeholder }: TextInputMarkup): Html {
  const words = WORDS[kind];
  return fieldInside({
    id,
    label: label ?? words.label,
    optional,
    help: help ?? words.help,
    missing: missing ?? words.missing,
    ...(wrong ?? words.wrong ? { wrong: wrong ?? words.wrong! } : {}),
    control: (tie) =>
      html`<input ${tie} ${attributes({
        ...KINDS[kind],
        name: name ?? words.name,
        ...(value ? { value } : {}),
        ...(placeholder ? { placeholder } : {}),
        ...(readonly && { readonly: "" }),
        ...(disabled && { disabled: "" }),
      })}>`,
  });
}

/** A sign at the start of a field, such as the glass. It lies in the field and never takes a press. */
export const atStart = (sign: Html): Html => html`<span class="xpui-text-input__start" aria-hidden="true">${sign}</span>`;

/** A small button at the end of a field, such as Show or Clear: 6px from the edge on three sides, and as high as the field to a finger. */
export const atEnd = ({ label, className, extra }: { readonly label: string | Html; readonly className: string; readonly extra: Readonly<Record<string, string>> }): Html =>
  buttonMarkup({ kind: "quiet", size: "small", className: `xpui-text-input__end ${className}`, label, extra });
