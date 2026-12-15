import { attributes, html, type Html } from "../../core/index.ts";
import { fieldInside } from "../form-field/markup.ts";

export interface TextAreaMarkup {
  /** Once on a page. */
  readonly id: string;
  readonly name?: string;
  readonly label?: string;
  readonly help?: string;
  readonly optional?: boolean;
  readonly rows?: number;
  readonly value?: string;
  readonly readonly?: boolean;
  readonly disabled?: boolean;
}

/** The inside of the piece: our field round the browser's own `textarea`, with the counter under its lower edge. The limit is the piece's option. */
export const textAreaInside = ({ id, name = "message", label = "Message", help = "Add anything we should know.", optional = false, rows = 4, value = "", readonly, disabled }: TextAreaMarkup): Html =>
  html`<div class="xpui-form-field">${fieldInside({
    id,
    label,
    help,
    optional,
    missing: "Write a message.",
    wrong: "That is longer than it may be.",
    control: (tie) =>
      html`<textarea ${tie} ${attributes({ name, rows: String(rows), autocomplete: "off", ...(readonly && { readonly: "" }), ...(disabled && { disabled: "" }) })}>${value}</textarea><span class="xpui-text-area__count" aria-hidden="true"></span><span class="xpui-text-area__said" role="status"></span>`,
  })}</div>`;
