import { html, type Html } from "../../core/index.ts";

/** A fixed horizon makes the bottom edge easy to track when the browser bars move. */
const horizon = (): Html =>
  html`<svg class="xpui-steady-phone-height__horizon" aria-hidden="true" viewBox="0 0 320 220" preserveAspectRatio="xMidYMid slice">
    <circle cx="141" cy="78" r="34" fill="currentColor"/>
    <path fill="currentColor" opacity=".38" d="M0 120Q64 56 145 103T320 64V220H0Z"/>
    <path fill="currentColor" d="M0 146Q72 177 151 126T320 149V220H0Z"/>
  </svg>`;
export const steadyWords = (): Html =>
  html`<div class="xpui-steady-phone-height__poster">${horizon()}<h2 class="xpui-display">Dusk</h2></div>`;

/** The one real line on the start page's card: the row that comes after the section. */
export const CARD_LINE = "Next row";

/**
 * One half of the start page's card: the same phone page drawn small. The full-height section ends in a line in the accent,
 * the next row is under it, and the browser's bar stands over the foot of the screen. Which half has the bar is the
 * stylesheet's business.
 */
const cardScreen = (): Html =>
  html`<span class="xpui-steady-phone-height__screen"><span class="xpui-steady-phone-height__page">${horizon()}</span><span class="xpui-steady-phone-height__row">${CARD_LINE}</span><span class="xpui-steady-phone-height__bar"></span></span>`;

/** The card: two halves of one phone page, with the bar in one and gone in the other. It is a picture, so it says nothing. */
export const steadyCard = (): Html => html`${cardScreen()}${cardScreen()}`;
