import { attributes, html, type Html } from "../../core/index.ts";

export interface Toggle {
  readonly label: string | Html;
  readonly value: string;
  /** What a screen reader hears where the label is short or a sign: "Monday" for "Mon". */
  readonly name?: string;
  readonly on?: boolean;
}

/** The switches, on one surface: any number of them may be on. A form sends `name` once for each. */
export const toggleRow = (name: string, label: string, toggles: readonly Toggle[]): Html =>
  html`<span class="xpui-toggle-group__row" role="group" aria-label="${label}">${toggles.map(
    ({ label, value, name: heard, on }) =>
      html`<label class="xpui-toggle-group__item"><input class="xpui-toggle-group__input" ${attributes({ type: "checkbox", name, value, ...(heard && { "aria-label": heard }), ...(on && { checked: "" }) })}><span class="xpui-toggle-group__word">${label}</span></label>`,
  )}</span>`;
