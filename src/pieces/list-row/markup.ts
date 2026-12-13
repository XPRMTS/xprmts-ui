import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { checkboxTag } from "../checkbox/markup.ts";
import { statusDrawing } from "../status-light/markup.ts";
import type { Status } from "../status-light/status-light.ts";
import { stateWords } from "./list-row.ts";

export interface Row {
  readonly title: string;
  readonly line?: string;
  /** Someone's state, as a light in front of the title. The page adds the status light's own script, and only a page that shows one. */
  readonly state?: Status;
  /** The state in words, for a screen reader: "Busy". */
  readonly word?: string;
  /** It can be chosen: a box in front, and a press anywhere in the row ticks it. It leads nowhere then. */
  readonly choose?: { readonly name?: string; readonly value?: string; readonly checked?: boolean; readonly disabled?: boolean };
  /** Where it leads. Without one, `press` makes it a button, and without either it is only text. */
  readonly href?: string;
  readonly press?: boolean;
  /** Not read yet, in your words. */
  readonly unread?: string;
  /** A short text, or markup: a button, a badge. */
  readonly end?: string | Html;
  /** The words of a button that marks an unread row as read. It stands in place of `end` until it is pressed. */
  readonly read?: string;
}

const arrow = html`<svg class="xpui-list-row__arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9.5M8.5 4l4 4-4 4"/></svg>`;

/** Our checkbox, with a label that covers the row. Its own script only moves the fill: without that the tick is there at once. */
const chooser = (title: string, choose: NonNullable<Row["choose"]>): Html =>
  checkboxTag(attributes({ class: "xpui-checkbox xpui-list-row__choose", "data-xpui": "checkbox" }), { boxes: [{ ...choose, extra: { "aria-label": title } }] });

/** The rows of a list, each an `li`. */
export const listRows = (rows: readonly Row[]): Html =>
  html`${rows.map(({ title, line, state, word, choose, href, press, unread, end = "", read }) => {
    const tag = choose ? "div" : href !== undefined ? "a" : press ? "button" : "div";
    const tells = attributes({ class: "xpui-list-row__main", ...(tag === "a" ? { href: href! } : tag === "button" && { type: "button" }) });
    return html`<li class="xpui-list-row__row"><${tag} ${tells}><span class="xpui-list-row__title">${state ? statusDrawing({ state, className: "xpui-list-row__light", mountsItself: true }) : ""}${title}${
      state ? html`<span class="xpui-list-row__state">, ${word ?? stateWords[state]}</span>` : ""
    }${
      unread ? html`<span class="xpui-list-row__unread"><span class="xpui-list-row__said">, ${unread}</span></span>` : ""
    }</span>${line ? html`<span class="xpui-list-row__line">${line}</span>` : ""}${tag === "div" ? "" : arrow}</${tag}>${choose ? chooser(title, choose) : ""}<div class="xpui-list-row__end"><div class="xpui-list-row__is">${end}</div>${
      unread && read ? buttonMarkup({ label: read, kind: "quiet", size: "small", className: "xpui-list-row__read", extra: { "aria-label": `${read}: ${title}` } }) : ""
    }</div></li>`;
  })}`;
