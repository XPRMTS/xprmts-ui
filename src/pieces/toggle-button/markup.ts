import { html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";

export const toggleButton = (label: string, pressed = false): Html =>
  buttonMarkup({
    kind: "quiet",
    slice: "none",
    className: "xpui-toggle-button__key",
    extra: { value: label, "aria-label": label, "aria-pressed": String(pressed) },
    label: html`<span class="xpui-toggle-button__face" aria-hidden="true">${glyph(label)}<span>${label}</span></span>`,
  });

function glyph(label: string): Html {
  if (!["Bold", "Italic", "Mute"].includes(label)) return html``;
  const path = label === "Bold" ? html`<path stroke-width="2.8" d="M6 4h6a4 4 0 0 1 0 8H6zm0 8h7a4 4 0 0 1 0 8H6z"/>`
    : label === "Italic" ? html`<path d="M11 4h8M5 20h8m2-16L9 20"/>`
    : label === "Mute" ? html`<path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="xpui-toggle-button__waves" d="M16 9q3 3 0 6m3-9q6 6 0 12"/><path class="xpui-toggle-button__cross" d="m16 10 5 5m0-5-5 5"/>`
    : html``;
  return html`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${path}</svg>`;
}
