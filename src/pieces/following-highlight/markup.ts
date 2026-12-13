import { html, type Html } from "../../core/index.ts";

const row = ["Work", "Notes", "Prints", "Letters"] as const;
const list = ["Cut paper", "Torn posters", "Scanned grain", "Tape and ink"] as const;

/** A row of links, and under it a list of links: each group has its own patch of light. */
export const followInside = (): Html => html`<nav class="xpui-following-highlight__group" aria-label="Sections">${row.map((word, i) => html`<a class="xpui-following-highlight__link" href="#follow-${i + 1}">${word}</a>`)}</nav>
  <ul class="xpui-following-highlight__group xpui-following-highlight__group--list">${list.map((word, i) => html`<li><a class="xpui-following-highlight__link" href="#follow-${i + 5}">${word}</a></li>`)}</ul>`;
