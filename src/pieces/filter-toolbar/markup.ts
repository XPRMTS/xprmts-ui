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

/** The inside of the piece: a toolbar of selects and a button that clears them, the count, and the list they filter. */
export const toolbarInside = (): Html =>
  html`<div class="xpui-filter-toolbar__bar" role="group" aria-label="Filters">${FILTERS.map(
    ({ name, label, options }) =>
      html`<div class="xpui-select xpui-filter-toolbar__filter"><div class="xpui-form-field">${selectInside({ id: `xpui-filter-toolbar-${name}`, name, label, options, chosen: options[0] })}</div></div>`,
  )}</div>
<div class="xpui-filter-toolbar__foot"><p class="xpui-filter-toolbar__count">${countWords(WORK.length)}</p>${buttonMarkup({ kind: "quiet", slice: "none", size: "small", label: "Clear all", className: "xpui-filter-toolbar__clear", extra: { disabled: "" } })}</div>
<ul class="xpui-filter-toolbar__list" role="list">${WORK.map(
    ([title, status, type, date]) =>
      html`<li ${attributes({ class: "xpui-filter-toolbar__item", "data-xpui-status": status, "data-xpui-type": type, "data-xpui-date": date })}><div class="xpui-filter-toolbar__row"><span class="xpui-filter-toolbar__title">${title}</span><span class="xpui-filter-toolbar__meta">${status} · ${type} · ${date}</span></div></li>`,
  )}</ul>`;
