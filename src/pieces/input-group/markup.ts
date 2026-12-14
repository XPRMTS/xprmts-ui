import { attributes, html, type Html } from "../../core/index.ts";
import { icon } from "../button/icons.ts";
import { buttonMarkup } from "../button/markup.ts";
import { fieldMarkup } from "../form-field/markup.ts";

export interface InputGroupMarkup {
  /** The text field's `id`, once on a page. */
  readonly id: string;
  readonly label: string;
  /** What the form sends. */
  readonly name: string;
  readonly help: string;
  /** In front of the text and behind it: words such as `https://` and `kg`, or an icon. They are labels of the field, so a press on them goes to the text. */
  readonly start?: string | Html;
  readonly end?: string | Html;
  /** A button joined to the end that copies what is in the field. This is its name for a screen reader, such as "Copy invite link". */
  readonly copy?: string;
  /** `inputmode`, `autocomplete`, `pattern`, `readonly`, `placeholder`, `value`. */
  readonly input?: Readonly<Record<string, string>>;
}

const addon = (id: string, words: string | Html, at: "start" | "end"): Html =>
  html`<label class="xpui-input-group__addon" for="${id}" data-xpui-at="${at}">${words}</label>`;

/** The inside of the piece: our field's label and help round one box that holds the parts and the text field. */
export const inputGroupInside = ({ id, label, name, help, start, end, copy, input = {} }: InputGroupMarkup): Html =>
  fieldMarkup({
    id,
    label,
    help,
    control: () =>
      html`<span class="xpui-input-group__box xpui-corner">${start ? addon(id, start, "start") : ""}<input class="xpui-input-group__input" ${attributes({
        id,
        name,
        type: "text",
        autocomplete: "off",
        autocapitalize: "none",
        autocorrect: "off",
        spellcheck: "false",
        "aria-describedby": `${id}-help`,
        ...input,
      })}>${end ? addon(id, end, "end") : ""}${
        copy
          ? buttonMarkup({
              kind: "quiet",
              slice: "none",
              className: "xpui-input-group__button xpui-copies",
              label: html`${icon("copy")}<span class="xpui-input-group__word">Copy</span>`,
              done: html`<span class="xpui-input-group__word">Copied</span>`,
              failed: html`<span class="xpui-input-group__word">Failed</span>`,
              extra: { "aria-label": copy },
            })
          : ""
      }</span><span class="xpui-input-group__said" role="status"></span>`,
  });
