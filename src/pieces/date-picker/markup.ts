import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { fieldInside } from "../form-field/markup.ts";

export interface DateWords {
  /** A first and a last day: the days between are nights. */
  readonly range?: boolean;
  readonly label: string;
  /** For the last day of a range. */
  readonly endLabel?: string;
  /** What the form sends: the day as `2026-12-24`. */
  readonly name: string;
  readonly endName?: string;
  readonly value?: string;
  readonly endValue?: string;
  /** The earliest and the latest day that can be chosen, and the days that can't: `2026-12-24 2026-12-25`, or `weekends`. */
  readonly min?: string;
  readonly max?: string;
  readonly off?: string;
  /** Said when a form is sent without it. */
  readonly missing?: string;
  readonly id?: string;
  /** Open from the start, in a place of its own. */
  readonly stands?: boolean;
}

const calendar = html`<svg class="xpui-date-picker__sign" viewBox="0 0 16 16" aria-hidden="true"><rect x="2.4" y="3.4" width="11.2" height="10" rx="2"/><path d="M2.4 6.8h11.2M5.4 2v2.4M10.6 2v2.4"/></svg>`;
const arrow = (way: "back" | "on"): Html =>
  html`<svg class="xpui-date-picker__arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="${way === "back" ? "M9.8 3.6 5.4 8l4.4 4.4" : "M6.2 3.6 10.6 8l-4.4 4.4"}"/></svg>`;

/** The words under the calendar, with the number of nights between them: a rolling number, without the voice of its own that it has elsewhere. */
const count = html`<p class="xpui-date-picker__count"><span class="xpui-date-picker__words"></span><span class="xpui-date-picker__number" hidden><span class="xpui-rolling-number"><span class="xpui-rolling-number__said"></span></span></span><span class="xpui-date-picker__words"></span></p>`;

/**
 * Text fields that take a day in the language of the page, each with a button for the calendar. What is typed is the
 * browser's own input; the script adds a hidden field that sends the day as `2026-12-24`, and the name moves to it. Without the
 * script the fields are plain text that send what is typed, and the buttons and the calendar stay out of sight.
 */
export function dateTag(
  root: Html,
  { range = false, label, endLabel = "Last day", name, endName = "last-day", value = "", endValue = "", min, max, off, missing = "Choose a date", id = "xpui-date-picker", stands = false }: DateWords,
): Html {
  const field = (own: string, words: string, nameOf: string, iso: string): Html =>
    html`<div class="xpui-form-field xpui-date-picker__field">${fieldInside({
      id: own,
      label: words,
      missing,
      control: (tie) =>
        html`<input ${tie} ${attributes({ name: nameOf, value: iso, inputmode: "numeric", autocomplete: "off", autocapitalize: "off", spellcheck: "false" })}>${buttonMarkup({
          label: calendar,
          kind: "bare",
          size: "small",
          icon: "only",
          className: "xpui-date-picker__opener",
          extra: { type: "button", hidden: "", "aria-label": `${words}: choose in a calendar`, "aria-haspopup": "dialog", "aria-expanded": String(stands), "aria-controls": `${id}-panel` },
        })}`,
    })}</div>`;
  const rules = attributes({
    ...(min !== undefined && { "data-xpui-min": min }),
    ...(max !== undefined && { "data-xpui-max": max }),
    ...(off !== undefined && { "data-xpui-off": off }),
  });
  const panel = attributes({ class: "xpui-date-picker__panel", id: `${id}-panel`, role: "dialog", "aria-label": range ? "Choose the days" : "Choose a date", tabindex: "-1", ...(!stands && { popover: "manual" }) });
  const step = (way: "back" | "on"): Html =>
    buttonMarkup({
      label: arrow(way),
      kind: "quiet",
      size: "small",
      icon: "only",
      className: `xpui-date-picker__step xpui-date-picker__step--${way}`,
      extra: { type: "button", "aria-label": way === "back" ? "Previous month" : "Next month", "data-xpui-way": way === "back" ? "-1" : "1" },
    });
  return html`<div ${root} ${rules}><div class="xpui-date-picker__fields">${field(`${id}-a`, label, name, value)}${range ? field(`${id}-b`, endLabel, endName, endValue) : ""}</div><div ${panel}>${step("back")}${step("on")}<div class="xpui-date-picker__stage"></div><div class="xpui-date-picker__foot">${count}${buttonMarkup({
    label: "Today",
    kind: "quiet",
    size: "small",
    className: "xpui-date-picker__today",
    extra: { type: "button" },
  })}</div><p class="xpui-date-picker__said" role="status"></p></div></div>`;
}
