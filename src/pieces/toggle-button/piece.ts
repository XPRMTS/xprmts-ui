import { definePiece, html } from "../../core/index.ts";
import { toggleButton } from "./markup.ts";

export const piece = definePiece({
  name: "toggle-button", title: "Toggle button", version: "1.0.0", linkVersion: 1,
  files: { css: "toggle-button.css", module: "toggle-button.ts" },
  uses: ["button"],
  params: [{
    kind: "bool", id: "single", label: "One button", group: "Content",
    description: "Show Mute on its own.", drives: { attr: "data-xpui-single" }, default: false,
  }],
  presets: [{ id: "mute", title: "Mute", values: { single: true } }],
  markup: (root, { single }) => html`<fieldset ${root} disabled aria-label="Editor">${single ? "" : [toggleButton("Bold"), toggleButton("Italic")]}${toggleButton("Mute")}</fieldset>`,
});
