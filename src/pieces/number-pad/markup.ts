import { html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { fieldMarkup } from "../form-field/markup.ts";
import { keyCaps } from "../key-cap/markup.ts";

const keys = [..."123456789", "Backspace", "0", "Enter"].map((key) => buttonMarkup({
  label: key === "Backspace" ? "Delete" : key,
  kind: key === "Enter" ? "main" : "quiet", slice: "none",
  className: "xpui-number-pad__key", extra: { "data-xpui-key": key },
}));

export function numberPadInside(id = "xpui-amount"): Html {
  const amount = fieldMarkup({
    id, label: "Quantity", help: "Up to 6 digits", missing: "Enter a quantity.", wrong: "Use up to 6 digits.",
    control: (tie) => html`<input ${tie} type="text" inputmode="numeric" name="amount" dir="ltr" autocomplete="off" pattern="[0-9]{1,6}" maxlength="6" placeholder="0">`,
  });
  return html`<div class="xpui-number-pad__display">${amount}<span class="xpui-number-pad__hint">${keyCaps(["Enter"])} to confirm</span></div><div class="xpui-number-pad__keys" dir="ltr" hidden>${keys}</div>`;
}
