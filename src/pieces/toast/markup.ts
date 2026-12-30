import { attributes, html, type Html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";
import { buttonMarkup } from "../button/markup.ts";

export interface Message {
  /** What happened, in a few words: "3 files archived". Two lines at most, or nobody reads it in time. */
  readonly words: string;
  /** What can still be done about it: "Undo", "Try again". */
  readonly act?: string;
  /** What the page is told when that is pressed: which files, which project. */
  readonly value?: string;
  /** Something went wrong. It has the sign for it, and stays longer. */
  readonly trouble?: boolean;
}

export interface ToastMarkup {
  /** The name of the place where the messages appear, for a screen reader. */
  readonly name?: string;
  /** What the cross is called. The message follows it: "Close: 3 files archived". */
  readonly close?: string;
  /** A button that shows a message by itself. Most pages have none, and call `show`. */
  readonly opener?: Message & { readonly label: string | Html };
  /** A part of the page, where it stands in the markup, and not at the edge of the window. With a message, or `true` for an empty place. */
  readonly stands?: Message | true;
  readonly align?: "start" | "center" | "end";
  /** CSS class supplied by the parent component. */
  readonly className?: string;
}

/** The place for messages inside another piece. It has no `data-xpui`: the piece around it mounts it, with `mountToast` from inside.ts. */
export function toastMarkup({ className, align = "end", ...words }: ToastMarkup): Html {
  const root = attributes({
    class: className === undefined ? "xpui-toast" : `xpui-toast ${className}`,
    ...(align !== "end" && { "data-xpui-align": align }),
    ...(words.stands && { "data-xpui-stands": "true" }),
  });
  return toastTag(root, words);
}

const cross = html`<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>`;

/** The time that is left, along the edge of the surface. The script sets it on the sheet that is the toast. */
const line = html`<svg class="xpui-toast__time"><rect pathLength="1"/></svg>`;

/** With every part a message can have. The script copies it out of the `template`, and takes out what it does not need. */
const whole: Message = { words: "", act: " ", trouble: true };

function messageTag({ words, act, value, trouble }: Message, close: string): Html {
  const part = attributes({ class: "xpui-toast__message", ...(trouble && { "data-xpui-trouble": "" }), ...(value !== undefined && { "data-xpui-value": value }) });
  return html`<div ${part}><div class="xpui-toast__says">${trouble ? needsAttention() : ""}<span class="xpui-toast__words">${words}</span><button class="xpui-toast__close" type="button" ${attributes({ "aria-label": words === "" ? close : `${close}: ${words}` })}>${cross}</button></div>${act === undefined ? "" : html`<button class="xpui-toast__act" type="button">${act}</button>`}</div>`;
}

export function toastTag(root: Html, { name = "Messages", close = "Close", opener, stands }: Omit<ToastMarkup, "align" | "className">): Html {
  const says = opener && {
    "data-xpui-says": opener.words,
    ...(opener.act !== undefined && { "data-xpui-act": opener.act }),
    ...(opener.value !== undefined && { "data-xpui-value": opener.value }),
    ...(opener.trouble && { "data-xpui-trouble": "" }),
  };
  const button = opener ? buttonMarkup({ label: opener.label, kind: "quiet", className: "xpui-toast__opener", extra: says! }) : "";
  const place = attributes({ class: "xpui-toast__place", role: "region", "aria-label": name, "aria-keyshortcuts": "F8", ...(!stands && { popover: "manual" }) });
  return html`<div ${root}>${button}<div ${place}><div class="xpui-toast__surface">${stands && stands !== true ? messageTag(stands, close) : ""}</div></div><template>${messageTag(whole, close)}${line}</template></div>`;
}
