import { html, type Html } from "../../core/index.ts";
import { everyIcon } from "../../icons/all.ts";
import { arrowRight, calendar, check, chevronDown, copy, edit, eye, link, lock, search, sun, volume, type Drawing } from "../../icons/drawings.ts";
import { icon } from "../../icons/icon.ts";

/** The twelve on the start page's card: straight lines, rings and boxes, so the family shows. */
export const CARD: readonly Drawing[] = [search, arrowRight, chevronDown, check, copy, link, edit, eye, lock, calendar, volume, sun];

/** "arrow-right" is said "Arrow right". */
export const titleOf = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1).replaceAll("-", " ");

/** The card: twelve icons, each named for a screen reader, standing still. */
export const cardMarkup = (size: number, name: string = arrowRight.name): Html => {
  const chosen = everyIcon.find((drawing) => drawing.name === name);
  const drawings = chosen && !CARD.includes(chosen) ? [...CARD.slice(0, -1), chosen] : CARD;
  return html`<ul class="xpui-icon-set__grid" aria-label="Icons">${drawings.map((drawing) => html`<li class="xpui-icon-set__cell">${icon(drawing, { size, label: titleOf(drawing.name) })}</li>`)}</ul>`;
};

/** Every icon with the name a page imports it by. The names are the words here, so the icons are hidden from a screen reader. */
export const allMarkup = (size: number): Html =>
  html`<ul class="xpui-icon-set__all" aria-label="Icons">${everyIcon.map(
    (drawing) => html`<li class="xpui-icon-set__item">${icon(drawing, { size })}<code class="xpui-icon-set__name">${drawing.name}</code></li>`,
  )}</ul>`;

/** The one icon a page copies: decorative, as it stands beside words. */
export const oneMarkup = (name: string, size: number): Html => icon(everyIcon.find((drawing) => drawing.name === name) ?? arrowRight, { size });
