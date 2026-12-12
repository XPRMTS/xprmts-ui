import { attributes, html, type Html } from "../../core/index.ts";
import { needsAttention } from "../../core/signs.ts";
import { buttonMarkup } from "../button/markup.ts";

export interface DialogField {
  readonly label: string;
  readonly name?: string;
  readonly value?: string;
  /** Said when it is left empty. Without these words it may be empty. */
  readonly missing?: string;
  /** Anything else for the input: `type`, `autocomplete`, `maxlength`. */
  readonly extra?: Readonly<Record<string, string>>;
}

export interface DialogWords {
  /** On the button that opens it. Leave it out when something else on the page calls `open()`. */
  readonly opener?: string | Html;
  /** What is asked, and its name for a screen reader. */
  readonly title: string;
  /** What will happen. Read out together with the title, so keep it short. A line break stays one. */
  readonly text?: string;
  readonly field?: DialogField;
  /** Anything longer. It scrolls, and the answers stay in view. Whatever has `data-xpui-close` in it closes the dialog. */
  readonly body?: Html;
  /** The answer that does no harm, such as "Keep it". Leave it out where there is only one answer. */
  readonly no?: string;
  /** The answer that does it: say what, as in "Delete project", never "OK". */
  readonly yes: string;
  readonly working?: string;
  readonly done?: string;
  readonly failed?: string;
}

export interface DialogMarkup extends DialogWords {
  /** The dialog's id. Two copies may have the same one: the script tells them apart. */
  readonly id?: string;
  /** False when nothing is lost for good. Then the focus starts on the main answer, and pointed at it takes the accent. */
  readonly loses?: boolean;
  /** A press on the page around it closes it. */
  readonly outside?: boolean;
  readonly answers?: "row" | "stack";
  /** Open from the start, in a place of its own. */
  readonly stands?: boolean;
  /** A class of the piece around it. */
  readonly className?: string;
}

/** A dialog inside another piece. It has no `data-xpui`: the piece around it mounts it, with `mountDialogs` from inside.ts. */
export function dialogMarkup({ className, answers = "row", ...words }: DialogMarkup): Html {
  const root = attributes({
    class: className === undefined ? "xpui-dialog" : `xpui-dialog ${className}`,
    ...(words.loses === false && { "data-xpui-loses": "false" }),
    ...(words.outside && { "data-xpui-outside": "true" }),
    ...(answers !== "row" && { "data-xpui-answers": answers }),
    ...(words.stands && { "data-xpui-stands": "true" }),
  });
  return dialogTag(root, words);
}

/** `command` is for a page without JavaScript: there the browser itself opens and closes it. */
export function dialogTag(root: Html, { opener, title, text, field, body, no, yes, working, done, failed, id = "xpui-dialog", loses = true, outside = false, stands = false }: Omit<DialogMarkup, "className" | "answers">): Html {
  const first = stands ? undefined : field ? "field" : loses && no !== undefined ? "no" : "yes";
  const focus = (part: string): Record<string, string> => (part === first ? { autofocus: "" } : {});
  const panel = attributes({
    class: "xpui-dialog__window",
    id,
    "aria-labelledby": `${id}-title`,
    ...(text !== undefined && { "aria-describedby": `${id}-text` }),
    ...(!field && !outside && !stands && { role: "alertdialog" }),
    ...(stands && { open: "" }),
  });
  const input = field && attributes({ class: "xpui-dialog__field", id: `${id}-field`, name: field.name ?? "value", value: field.value ?? "", ...(field.missing !== undefined && { required: "" }), autocomplete: "off", enterkeyhint: "done", ...focus("field"), ...field.extra });
  // over the field, or without one over the answers
  const wrong = html`<p class="xpui-dialog__wrong" id="${id}-wrong">${needsAttention()}<span>${field?.missing ?? ""}</span></p>`;
  return html`<div ${root}>${
    opener === undefined ? "" : buttonMarkup({ label: opener, kind: "quiet", className: "xpui-dialog__opener", extra: { "aria-haspopup": "dialog", command: "show-modal", commandfor: id } })
  }<dialog ${panel}><form class="xpui-dialog__form" method="dialog"><h2 class="xpui-dialog__title" id="${id}-title">${title}</h2><div class="xpui-dialog__body">${
    text === undefined ? "" : html`<p class="xpui-dialog__text" id="${id}-text">${text}</p>`
  }${body ?? ""}${
    field && input ? html`<div class="xpui-dialog__line"><label class="xpui-dialog__label" for="${id}-field">${field.label}</label>${wrong}</div><input ${input}>` : ""
  }</div>${field ? "" : html`<div class="xpui-dialog__why"><div>${wrong}</div></div>`}<div class="xpui-dialog__answers">${
    no === undefined ? "" : buttonMarkup({ label: no, kind: "quiet", className: "xpui-dialog__no", extra: { "data-xpui-close": "", command: "close", commandfor: id, ...focus("no") } })
  }${buttonMarkup({ label: yes, className: "xpui-dialog__yes", extra: { type: "submit", ...(no !== undefined && { "data-xpui-slice": "none" }), ...(loses && { "data-xpui-tone": "trouble" }), ...focus("yes") }, ...(working !== undefined && { working }), ...(done !== undefined && { done }), ...(failed !== undefined && { failed }) })}</div></form><p class="xpui-dialog__said" role="status"></p></dialog></div>`;
}
