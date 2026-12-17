import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { selectInside } from "../select/markup.ts";
import { countWords } from "./filter-toolbar.ts";

/** Our own sample work. The first line of each filter is "Any ...": it turns the filter off. */
const FILTERS = [
  { name: "status", label: "Status", options: ["Any status", "Draft", "Review", "Published"] },
  { name: "type", label: "Type", options: ["Any type", "Collage", "Print", "Sticker sheet"] },
  { name: "date", label: "Date", options: ["Any date", "This week", "This month", "Earlier"] },
] as const;

const WORK: readonly (readonly [string, string, string, string])[] = [
  ["Torn map study", "Published", "Collage", "Earlier"],
  ["Paper skyline, night", "Review", "Collage", "This week"],
  ["Tape and halftone set", "Draft", "Sticker sheet", "This week"],
  ["Harbor cutout poster", "Published", "Print", "This month"],
  ["Scanned leaf pattern", "Review", "Print", "This month"],
  ["Ink and newsprint, no. 4", "Draft", "Collage", "This month"],
  ["Glued postcard grid", "Published", "Sticker sheet", "Earlier"],
  ["Fold-out garden plate", "Review", "Collage", "Earlier"],
];

// Small paper studies for the sample works. The titles carry the accessible names.
const prints = [
  html`<rect width="48" height="48" fill="var(--xpui-bone)"/><path fill="var(--xpui-trouble)" d="M0 0h29L14 24 0 19zM19 48l13-23 16 4v19z"/><path fill="var(--xpui-surface)" d="M33 0h15v19l-18 9-8-14zM0 25l19-4-7 27H0z"/>`,
  html`<rect width="48" height="48" fill="var(--xpui-accent)"/><circle cx="31" cy="16" r="11" fill="var(--xpui-bone)"/><path fill="var(--xpui-surface)" d="M0 48V19h9v10h4V13h8v23h5v-9h13V17h9v31z"/><path stroke="var(--xpui-lit)" stroke-width="2" d="M16 18v9M3 23v14m27-6v5m13-15v18"/>`,
  html`<rect width="48" height="48" fill="var(--xpui-accent)"/><circle cx="23" cy="22" r="17" fill="var(--xpui-surface)"/><path stroke="var(--xpui-trouble)" stroke-width="9" d="M-4 8l55 28"/><path stroke="var(--xpui-bone)" stroke-dasharray="2 2" stroke-width="8" d="M1 46L43 4"/>`,
  html`<rect width="48" height="48" fill="var(--xpui-accent)"/><circle cx="16" cy="15" r="8" fill="var(--xpui-trouble)"/><path fill="var(--xpui-surface)" d="M0 25l14-6 15 7 19-10v32H0z"/><path fill="var(--xpui-bone)" d="M18 33l12-21v21zM6 35h36l-6 5H12z"/>`,
  html`<rect width="48" height="48" fill="var(--xpui-bone)"/><path fill="var(--xpui-surface)" d="M6 42Q5 9 42 6 43 43 6 42Z"/><path stroke="var(--xpui-bone)" fill="none" d="M0 48L39 9M14 34l3-18m3 12 16-3m-8-5 2-12"/>`,
  html`<rect width="48" height="48" fill="var(--xpui-bone)"/><path stroke="var(--xpui-surface)" stroke-width="22" stroke-dasharray="1.5 2" d="M13 0v48"/><circle cx="29" cy="25" r="13" stroke="var(--xpui-trouble)" stroke-width="6" fill="none"/>`,
  html`<rect width="48" height="48" fill="var(--xpui-bone)"/><path fill="var(--xpui-trouble)" d="M0 0h22v22H0zM26 26h22v22H26z"/><circle cx="34" cy="13" r="8" fill="var(--xpui-accent)"/><path fill="var(--xpui-surface)" d="M0 48l22-22v22z"/>`,
  html`<rect width="48" height="48" fill="var(--xpui-surface)"/><path fill="var(--xpui-bone)" d="M24 24Q0 24 5 5q19-5 19 19Q24 0 43 5q5 19-19 19 24 0 19 19-19 5-19-19 0 24-19 19-5-19 19-19"/><circle cx="24" cy="24" r="6" fill="var(--xpui-accent)"/>`,
];

const symbol = (path: string) => html`<svg class="xpui-filter-toolbar__icon" aria-hidden="true" viewBox="0 0 20 20"><path d="${path}"/></svg>`;

export const toolbarInside = (): Html =>
  html`<div class="xpui-filter-toolbar__head"><div class="xpui-filter-toolbar__heading">Artworks<span class="xpui-filter-toolbar__total" aria-hidden="true">${WORK.length}</span></div>
    <p class="xpui-filter-toolbar__count">${countWords(WORK.length)}</p>
    ${buttonMarkup({ kind: "bare", slice: "none", size: "small", label: html`${symbol("M3 8a7 7 0 1 1 1 7M3 3v5h5")}Clear all`, className: "xpui-filter-toolbar__clear", extra: { disabled: "" } })}</div>
  <div class="xpui-filter-toolbar__bar xpui-choices" role="group" aria-label="Filters">
    <div class="xpui-filter-toolbar__choices" role="group" aria-label="Status" hidden>${FILTERS[0].options.map((value, i) =>
      html`<button type="button" class="xpui-filter-toolbar__choice" data-xpui-value="${value}" aria-pressed="${i === 0 ? "true" : "false"}">${i ? value : "All"}</button>`)}</div>
    ${FILTERS.map(({ name, label, options }) =>
      html`<div class="xpui-select xpui-filter-toolbar__filter" data-xpui-label="hidden">
        ${name === "type" ? symbol("M2 7l8-4 8 4-8 4zM2 11l8 4 8-4M2 15l8 4 8-4") : name === "date" ? symbol("M4 5h12q1 0 1 1v10q0 1-1 1H4q-1 0-1-1V6q0-1 1-1M3 9h14M7 3v4m6-4v4") : ""}
        <div class="xpui-form-field">${selectInside({ id: `xpui-filter-toolbar-${name}`, name, label, options, chosen: options[0] })}</div></div>`)}
  </div>
  <div class="xpui-filter-toolbar__viewport">
  <ul class="xpui-filter-toolbar__list" role="list" tabindex="0" aria-label="Artworks">${WORK.map(
    ([title, status, type, date], index) =>
      html`<li ${attributes({ class: "xpui-filter-toolbar__item", "data-xpui-status": status, "data-xpui-type": type, "data-xpui-date": date })}><div class="xpui-filter-toolbar__fold"><div class="xpui-filter-toolbar__row">
        <svg class="xpui-filter-toolbar__print" viewBox="0 0 48 48" aria-hidden="true">${prints[index]!}</svg>
        <span class="xpui-filter-toolbar__title">${title}</span><span class="xpui-filter-toolbar__meta">${type} · ${date}</span>
        <span class="xpui-filter-toolbar__status">${status}</span></div></div></li>`,
  )}</ul></div>
  <div class="xpui-filter-toolbar__empty" hidden>No matching artworks<button type="button" class="xpui-filter-toolbar__relax">Clear filters</button></div>`;
