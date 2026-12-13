import { definePiece, html } from "../../core/index.ts";
import { groupActions, groupChoices } from "./markup.ts";

export const piece = definePiece({
  name: "button-group",
  title: "Button group",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "button-group.css", module: "button-group.ts" },
  uses: ["button"],
  params: [
    {
      kind: "enum",
      id: "does",
      label: "Does",
      group: "Shape",
      description: "Choose one of a few, or a few things to do side by side.",
      drives: { attr: "data-xpui-does" },
      default: "choose",
      options: [
        { value: "choose", label: "One is chosen" },
        { value: "act", label: "Each does something" },
      ],
    },
  ],
  presets: [{ id: "act", title: "Things to do", values: { does: "act" } }],
  markup: (root, { does }) =>
    does === "act"
      ? html`<div ${root} role="group" aria-label="Edit">${groupActions(["Cut", "Copy", "Paste"])}</div>`
      : html`<div ${root} role="radiogroup" aria-label="Show by">${groupChoices("show-by", ["Day", "Week", "Month"], "Week")}</div>`,
});
