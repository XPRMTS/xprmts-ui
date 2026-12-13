import { html, type Html } from "../../core/index.ts";

/**
 * What stands inside a section when the page has put nothing of its own there: a small headline. The section has no look, so
 * this is only something to stand on it.
 */
export const steadyWords = (): Html =>
  html`<div class="xpui-display-set"><p class="xpui-display-index">Steady phone height</p><h2 class="xpui-display">One screen, held</h2></div>`;

/** The one real line on the start page's card: the row that comes after the section. */
export const CARD_LINE = "Next row";

/**
 * One half of the start page's card: the same phone page drawn small. The full-height section ends in a line in the accent,
 * the next row is under it, and the browser's bar stands over the foot of the screen. Which half has the bar is the
 * stylesheet's business.
 */
const cardScreen = (): Html =>
  html`<span class="xpui-steady-phone-height__screen"><span class="xpui-steady-phone-height__page"></span><span class="xpui-steady-phone-height__row">${CARD_LINE}</span><span class="xpui-steady-phone-height__bar"></span></span>`;

/** The card: two halves of one phone page, with the bar in one and gone in the other. It is a picture, so it says nothing. */
export const steadyCard = (): Html => html`${cardScreen()}${cardScreen()}`;
