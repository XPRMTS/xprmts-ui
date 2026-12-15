import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";

export interface Action {
  readonly label: string;
  readonly value: string;
  /** What the button says once it is done: "Copy saved". */
  readonly done: string;
}

const chevron = html`<svg class="xpui-split-button__sign" viewBox="0 0 12 8" aria-hidden="true"><path d="M2 2 6 6 10 2"/></svg>`;

/**
 * The inside of the piece: one surface, with the action, the part that opens it, the line between them, and the other ways.
 * Behind it lies everything it may come to say, unseen: that is what makes it as wide and as high as it is.
 */
export function splitInside({ actions, more, failed = "Try again", id = "xpui-split-button-ways" }: { readonly actions: readonly Action[]; readonly more: string; readonly failed?: string; readonly id?: string }): Html {
  const [first, ...others] = actions;
  const sizes = actions.map(({ label, value, done }) => html`<span ${attributes({ class: "xpui-split-button__action", "data-xpui-value": value, "data-xpui-done": done })}>${label}</span><span class="xpui-split-button__wide">${done}</span>`);
  const ways = others.map(({ label, value }) => html`<button ${attributes({ class: "xpui-split-button__way", type: "button", role: "menuitem", tabindex: "-1", "data-xpui-value": value })}><span>${label}</span></button>`);
  return html`<span class="xpui-split-button__sizer" aria-hidden="true">${sizes}<span class="xpui-split-button__wide">${failed}</span></span><div class="xpui-split-button__body"><div class="xpui-split-button__surface">${buttonMarkup({
    slice: "none",
    className: "xpui-split-button__main",
    label: html`<span class="xpui-split-button__word">${first!.label}</span>`,
    done: html`<span class="xpui-split-button__done">${first!.done}</span>`,
    failed,
  })}<button ${attributes({ class: "xpui-split-button__more", type: "button", "aria-label": more, "aria-haspopup": "menu", "aria-expanded": "false", "aria-controls": id })}>${chevron}</button><div class="xpui-split-button__window"><div ${attributes({ class: "xpui-split-button__list", id, role: "menu", "aria-label": more, tabindex: "-1" })}>${ways}</div></div></div></div><span class="xpui-split-button__unseen xpui-split-button__said" role="status"></span>`;
}
