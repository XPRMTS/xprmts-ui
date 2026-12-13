import { attributes, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";

/** Two to four buttons for things to do. Each says what happens, and the page listens for the click. */
export const groupActions = (labels: readonly (string | Html)[]): Html =>
  html`${labels.map((label) => buttonMarkup({ label, kind: "bare", className: "xpui-button-group__item" }))}`;

/** Two to four choices, one of them chosen: real radio inputs, so a form sends `name` and the arrow keys work. */
export const groupChoices = (name: string, labels: readonly string[], chosen = labels[0]): Html =>
  html`${labels.map(
    (label) =>
      html`<label class="xpui-button-group__item xpui-button-group__choice"><input class="xpui-button-group__input" ${attributes({ type: "radio", name, value: label, ...(label === chosen && { checked: "" }) })}>${label}</label>`,
  )}`;
