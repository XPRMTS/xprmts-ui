import { landscape } from "./landscape.ts";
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

const artwork = (ground: Ground): Html =>
  html`<div class="xpui-before-after__sheet xpui-before-after__print" data-xpui-ground="${ground}">${landscape(ground === "dark")}</div>`;

const sign = (d: string): Html => html`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

export function beforeAfterInside(card = false): Html {
  const sheet = card ? sheetMarkup : artwork;
  const label = card ? "One card in light and dark" : "An alpine lake by day and night";
  return html`<div class="xpui-before-after__stage" role="group" aria-label="${label}">
    <input class="xpui-before-after__range" type="range" min="0" max="100" step="1" value="50" aria-label="${card ? "Light version width" : "Daylight width"}">
    <div class="xpui-before-after__sheets">
      ${sheet("light")}<div class="xpui-before-after__over">${sheet("dark")}</div>
      <svg class="xpui-before-after__blade" aria-hidden="true" focusable="false"><path class="xpui-before-after__edge" d=""/></svg>
      <span class="xpui-before-after__grip" aria-hidden="true">${sign("M8 7l-5 5 5 5M16 7l5 5-5 5")}</span>
    </div>
  </div>
  <div class="xpui-before-after__tools">
    <button type="button" class="xpui-before-after__day">${sign("M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.6 1.6m12.8 12.8L20 20M4 20l1.6-1.6M18.4 5.6L20 4")}<span>${card ? "Light" : "Day"}</span></button>
    <button type="button" class="xpui-before-after__half" aria-label="50% · Center divider" title="Center divider">${sign("M12 3v18M8 8H4v8h4M16 8h4v8h-4")}<span>50%</span></button>
    <button type="button" class="xpui-before-after__night">${sign("M21 14A9.5 9.5 0 0 1 10 3a9.3 9.3 0 1 0 11 11Z")}<span>${card ? "Dark" : "Night"}</span></button>
    ${card ? "" : html`<input class="xpui-before-after__files" type="file" accept="image/*" multiple hidden>
    <button type="button" class="xpui-before-after__open" aria-label="Compare two images" title="Compare two images">${sign("M13 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8M3 17l5-5 4 4 4-4 5 5M16 5h6m-3-3v6M8 8h.1")}${sign("M3 4v6h6M3 10a9 9 0 1 1 2 9")}</button>`}
  </div>
  <span class="xpui-before-after__message" role="status"></span>`;
}
