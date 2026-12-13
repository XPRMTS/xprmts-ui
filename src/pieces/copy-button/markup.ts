import { html, type Html } from "../../core/index.ts";
import { icon } from "../button/icons.ts";
import { buttonMarkup, type ButtonMarkup } from "../button/markup.ts";

export interface CopyWords {
  /** What is copied. */
  readonly text: string;
  readonly label?: string;
  readonly kind?: ButtonMarkup["kind"];
  /** Shows the text in front of the button, on one surface with it. */
  readonly shown?: boolean;
}

/** The inside of the piece. Without the text on show, the button carries it. */
export const copyInside = ({ text, label = "Copy", kind = "quiet", shown = false }: CopyWords): Html =>
  html`${shown ? html`<code class="xpui-copy-button__text">${text}</code>` : ""}${buttonMarkup({
    kind,
    size: shown ? "small" : "medium",
    slice: "none",
    className: "xpui-copy-button__button",
    label: html`${icon("copy")}${label}`,
    done: "Copied",
    failed: "Failed",
    ...(!shown && { extra: { "data-xpui-copies": text } }),
  })}<span class="xpui-copy-button__said" role="status"></span>`;
