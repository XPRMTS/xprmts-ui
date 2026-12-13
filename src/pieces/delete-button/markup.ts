import { html, type Html } from "../../core/index.ts";
import { buttonMarkup, type ButtonMarkup } from "../button/markup.ts";

export interface DeleteWords {
  /** What goes, as in "Delete project". */
  readonly label: string;
  /** What it asks in the same place. Short: the button is as wide as this from the start. */
  readonly ask: string;
  readonly kind?: ButtonMarkup["kind"];
}

/** The inside of the piece: our button with both wordings in one cell, and the line that a screen reader hears. */
export const deleteInside = ({ label, ask, kind = "main" }: DeleteWords): Html =>
  html`${buttonMarkup({
    kind,
    slice: "none",
    tone: "trouble",
    className: "xpui-delete-button__button",
    label: html`<span class="xpui-delete-button__words"><span class="xpui-delete-button__label">${label}</span><span class="xpui-delete-button__ask">${ask}</span></span>`,
    working: "Deleting",
    done: "Deleted",
    failed: "Try again",
  })}<span class="xpui-delete-button__said" role="status"></span>`;
