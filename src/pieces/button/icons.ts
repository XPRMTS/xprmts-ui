import { html, type Html } from "../../core/index.ts";

/** Drawn on a grid of 16, one line wide, in the colour and the size of the words beside them. */
const lines = {
  plus: "M8 3v10M3 8h10",
  arrow: "M3 8h10M9 4l4 4-4 4",
  copy: "M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3",
  bin: "M2.5 4.5h11M6 4.5v-2h4v2M4 4.5l.7 9h6.6l.7-9",
} as const;

/** For a label: `html`${icon("plus")}New project``. A screen reader skips it, so a button with only an icon needs an `aria-label`. */
export const icon = (name: keyof typeof lines): Html =>
  html`<svg class="xpui-button__icon" viewBox="0 0 16 16" aria-hidden="true"><path d="${lines[name]}"/></svg>`;
