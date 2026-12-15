import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { switchMarkup } from "../switch/markup.ts";

export type Ground = "light" | "dark";

/** One version of the thing: a small card of our own pieces, on its own ground. It is drawn twice from this, and nothing differs but the ground. */
export const sheetMarkup = (ground: Ground): Html =>
  html`<div ${attributes({ class: "xpui-before-after__sheet", "data-xpui-ground": ground, role: "group", "aria-label": ground === "light" ? "Light version" : "Dark version" })}><div class="xpui-before-after__card"><h3 class="xpui-before-after__title">Morning reminders</h3>${switchMarkup({
    name: "Daily summary",
    words: { on: "A short note at 8:00", off: "No note", failed: "Press to try again" }, // short enough for one line in a narrow card
    on: true,
  })}${buttonMarkup({ label: "Save", working: "Saving", done: "Saved", className: "xpui-before-after__save", extra: { type: "button" } })}</div></div>`;

/** The two versions, the edge between them as one filled shape, and the range under it that the keyboard and a screen reader meet. */
export const beforeAfterInside = (): Html =>
  html`<div class="xpui-before-after__stage" role="group" aria-label="One card in light and in dark, with an edge between them"><input ${attributes({
    class: "xpui-before-after__range",
    type: "range",
    min: "0",
    max: "100",
    step: "1",
    value: "50",
    "aria-label": "Where light ends and dark begins",
  })}><div class="xpui-before-after__sheets">${sheetMarkup("light")}<div class="xpui-before-after__over">${sheetMarkup("dark")}</div><svg class="xpui-before-after__blade" aria-hidden="true" focusable="false"><path class="xpui-before-after__edge" d=""/></svg></div></div>`;
