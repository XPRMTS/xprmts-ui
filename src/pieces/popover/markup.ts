import { attributes, html, type Html } from "../../core/index.ts";
import { icon } from "../button/icons.ts";
import { buttonMarkup } from "../button/markup.ts";

export interface PopoverWords {
  /** On the button: what comes. */
  readonly label: string | Html;
  /** The panel's heading, and its name for a screen reader. */
  readonly title: string;
  readonly text?: string | Html;
  /** Whatever else is in the panel. A press on a link, or on anything with `data-xpui-close`, closes it. */
  readonly body?: Html;
}

export interface PopoverMarkup extends PopoverWords {
  /** The panel's id. Two copies may have the same one: the script tells them apart. */
  readonly id?: string;
  /** Render the panel inline on initial load. */
  readonly stands?: boolean;
  readonly align?: "start" | "center" | "end";
  readonly side?: "below" | "above";
  /** CSS class supplied by the parent component. */
  readonly className?: string;
}

/** A popover inside another piece. It has no `data-xpui`: the piece around it mounts it, with `mountPopovers` from inside.ts. */
export function popoverMarkup({ className, side = "below", align = "start", stands = false, ...words }: PopoverMarkup): Html {
  const root = attributes({
    class: className === undefined ? "xpui-popover" : `xpui-popover ${className}`,
    ...(side !== "below" && { "data-xpui-side": side }),
    ...(align !== "start" && { "data-xpui-align": align }),
    ...(stands && { "data-xpui-stands": "true" }),
  });
  return popoverTag(root, { ...words, ...(stands && { at: side }) });
}

const chevron = html`<svg class="xpui-opener__chevron" viewBox="0 0 12 8" aria-hidden="true"><path d="M2 2 6 6 10 2"/></svg>`;

/**
 * `popovertarget` is for a page without JavaScript: there the browser itself opens and closes the panel. With `at` it stands
 * open on that side of the button.
 */
export function popoverTag(root: Html, { label, title, text, body, id = "xpui-popover", at }: PopoverWords & { readonly id?: string; readonly at?: "below" | "above" }): Html {
  const opener = buttonMarkup({
    label: html`${label}${chevron}`,
    kind: "quiet",
    size: "small",
    className: "xpui-popover__opener xpui-opener",
    extra: { "aria-haspopup": "dialog", "aria-expanded": String(at !== undefined), "aria-controls": id, ...(!at && { popovertarget: id }) },
  });
  const panel = attributes({ class: "xpui-popover__panel", id, role: "dialog", "aria-labelledby": `${id}-title`, tabindex: "-1", ...(!at && { popover: "manual" }) });
  return html`<div ${root} ${at ? attributes({ "data-xpui-at": at }) : ""}>${opener}<div ${panel}><div class="xpui-popover__body" data-xpui-scroll><h3 class="xpui-popover__title" id="${id}-title">${title}</h3>${text === undefined ? "" : html`<p class="xpui-popover__text">${text}</p>`}${body ?? ""}</div></div></div>`;
}

export interface CopyMarkup {
  /** What is copied, for a screen reader. */
  readonly name: string;
  readonly value: string;
  readonly copy: string;
  readonly copied: string;
  readonly failed: string;
}

/** A value and the button that copies it. The popover's script does the copying, and says how it went. */
export const copyMarkup = ({ name, value, copy, copied, failed }: CopyMarkup): Html =>
  html`<div class="xpui-popover__field"><input class="xpui-popover__value" ${attributes({ value, "aria-label": name })} readonly>${buttonMarkup({ label: html`${icon("copy")}${copy}`, done: copied, failed, size: "small", slice: "none", className: "xpui-popover__copy xpui-copies" })}</div><p class="xpui-popover__said" role="status"></p>`;
