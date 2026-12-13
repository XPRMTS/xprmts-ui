import { html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { labelOf } from "./count-badge.ts";

/** Said to a screen reader, and unseen: "3 unread". Where the count is nothing, it says nothing. */
export const saidOf = (count: number, max: number, noun: string): Html =>
  html`<span class="xpui-count-badge__said">${count > 0 ? `${labelOf(count, max)} ${noun}` : ""}</span>`;

/** The struck figure. Unseen, the widest one it can show gives it its width, so nothing beside it moves. */
export const stampMarkup = (count: number, max: number): Html =>
  html`<span class="xpui-count-badge__stamp" aria-hidden="true"><span class="xpui-count-badge__room">${max}+</span><span class="xpui-count-badge__text">${labelOf(count, max)}</span></span>`;

const inbox = html`<svg class="xpui-button__icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 9.5l1.7-5.5h7.6l1.7 5.5v3.5h-11zM2.5 9.5h3.2l.8 1.6h3l.8-1.6h3.2"/></svg>`;

export interface CountMarkup {
  readonly count: number;
  readonly max: number;
  /** What is counted, in a word that stays the same as the number changes: "unread", "new". */
  readonly noun: string;
}

/**
 * An icon button with the count on its corner, a label with the count beside it, and two buttons that add one and clear. The count
 * belongs to the whole: every stamp in it shows the same number, and lands at the same moment.
 */
export function countInside({ count, max, noun }: CountMarkup): Html {
  const button = buttonMarkup({
    kind: "quiet",
    slice: "none",
    icon: "only",
    className: "xpui-count-badge__button",
    label: html`${inbox}<span class="xpui-count-badge__name">Inbox </span>${saidOf(count, max, noun)}`,
  });
  const step = (label: string, by: string): Html => buttonMarkup({ kind: "quiet", slice: "none", size: "small", label, extra: { "data-xpui-count-step": by } });
  return html`<span class="xpui-count-badge__host">${button}${stampMarkup(count, max)}</span>
  <span class="xpui-count-badge__label">Messages${stampMarkup(count, max)}${saidOf(count, max, noun)}</span>
  <span class="xpui-count-badge__steps">${step("Add one", "1")}${step("Clear", "clear")}</span>`;
}
