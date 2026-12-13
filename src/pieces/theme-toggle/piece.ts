import { definePiece, html } from "../../core/index.ts";
import { themeInside } from "./markup.ts";
import { defaults } from "./theme-toggle.ts";

export const piece = definePiece({
  name: "theme-toggle",
  title: "Theme toggle",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "theme-toggle.css", module: "theme-toggle.ts" },
  uses: ["button"],
  params: [
    {
      kind: "bool",
      id: "words",
      label: "Says the theme",
      group: "Shape",
      description: "Without its word it is a square with the sign, and a screen reader still hears which one it is.",
      drives: { attr: "data-xpui-words" },
      default: true,
    },
    {
      kind: "bool",
      id: "system",
      label: "As the system",
      group: "State",
      description: "A third stop that goes along with the visitor's own setting.",
      drives: { option: "system" },
      default: defaults.system,
    },
  ],
  presets: [{ id: "sign", title: "Only the sign", values: { words: false } }],
  markup: (root) => html`<span ${root}>${themeInside()}</span>`,
});
