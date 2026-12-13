import { html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";

export const toggleButton = (label: string, pressed = false): Html =>
  buttonMarkup({
    kind: "quiet",
    slice: "none",
    className: "xpui-toggle-button__key",
    extra: { value: label, "aria-pressed": String(pressed) },
    label: html`<span>${label}<span class="xpui-toggle-button__state" aria-hidden="true"><span>Off</span><span>On</span></span></span>`,
  });
