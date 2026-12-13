import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { fieldInside } from "../form-field/markup.ts";

export interface RangeWords {
  readonly label: string;
  readonly endLabel: string;
  /** What the form sends: each day as `2026-12-24`. */
  readonly name: string;
  readonly endName: string;
  readonly value?: string;
  readonly endValue?: string;
  /** The earliest and the latest day that can be chosen, and the days that can't: `2026-12-25 2026-12-26`, or `weekends`. */
  readonly min?: string;
  readonly max?: string;
  readonly off?: string;
  /** Said when a form is sent without them. */
  readonly missing?: string;
  readonly id?: string;
}

const arrow = (way: "back" | "on"): Html =>
  html`<svg class="xpui-date-range-picker__arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="${way === "back" ? "M9.8 3.6 5.4 8l4.4 4.4" : "M6.2 3.6 10.6 8l-4.4 4.4"}"/></svg>`;

/**
 * Two text fields with the count between them, and the calendar that both of them fill. Without the script the fields are plain
 * text and go with the form as they are, and the calendar stays out of sight.
 */
export function rangeTag(root: Html, { label, endLabel, name, endName, value = "", endValue = "", min, max, off, missing = "Choose the days", id = "xpui-date-range-picker" }: RangeWords): Html {
  const field = (own: string, words: string, nameOf: string, iso: string): Html =>
    html`<div class="xpui-form-field xpui-date-range-picker__field">${fieldInside({
      id: own,
      label: words,
      missing,
      control: (tie) => html`<input ${tie} ${attributes({ name: nameOf, value: iso, inputmode: "numeric", autocomplete: "off", autocapitalize: "off", spellcheck: "false" })}>`,
    })}</div>`;
  const rules = attributes({ ...(min !== undefined && { "data-xpui-min": min }), ...(max !== undefined && { "data-xpui-max": max }), ...(off !== undefined && { "data-xpui-off": off }) });
  const step = (way: "back" | "on"): Html =>
    buttonMarkup({
      label: arrow(way),
      kind: "bare",
      size: "small",
      icon: "only",
      className: "xpui-date-range-picker__step",
      extra: { type: "button", "aria-label": way === "back" ? "Previous month" : "Next month", "data-xpui-way": way === "back" ? "-1" : "1" },
    });
  return html`<div ${root} ${rules} role="group" ${attributes({ "aria-label": `${label}, ${endLabel}` })}><div class="xpui-date-range-picker__head">${field(`${id}-a`, label, name, value)}<p class="xpui-date-range-picker__count" aria-hidden="true"><span class="xpui-date-range-picker__counted"></span></p>${field(`${id}-b`, endLabel, endName, endValue)}</div><div class="xpui-date-range-picker__calendar"><div class="xpui-date-range-picker__bar">${step("back")}<p class="xpui-date-range-picker__line" aria-hidden="true"><span></span><span></span></p>${step("on")}</div><div class="xpui-date-range-picker__week" aria-hidden="true"></div><div class="xpui-date-range-picker__stage"></div></div><p class="xpui-date-range-picker__said" role="status"></p></div>`;
}
