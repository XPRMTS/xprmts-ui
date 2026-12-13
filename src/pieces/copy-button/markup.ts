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
  /** Only the icon, small: for the corner of a block of code. The label is its name then. */
  readonly only?: boolean;
}

/** The inside of the piece. Without the text on show, the button carries it. */
export const copyInside = ({ text, label = "Copy", kind = "quiet", shown = false, only = false }: CopyWords): Html =>
  html`${shown ? html`<code class="xpui-copy-button__text">${text}</code>` : ""}${buttonMarkup({
    kind,
    size: shown || only ? "small" : "medium",
    slice: "none",
    className: "xpui-copy-button__button xpui-copies",
    label: only ? icon("copy") : html`${icon("copy")}${label}`,
    done: only ? "" : "Copied",
    failed: only ? "" : "Failed",
    ...(only && { icon: "only" as const }),
    extra: { ...(!shown && { "data-xpui-copies": text }), ...(only && { "aria-label": label }) },
  })}<span class="xpui-copy-button__said" role="status"></span>`;
