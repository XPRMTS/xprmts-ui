import { definePiece, html } from "../../core/index.ts";
import { callToActionInside } from "./markup.ts";

export const piece = definePiece({
  name: "call-to-action",
  title: "Call to action",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "call-to-action.css", module: "call-to-action.ts" },
  uses: ["button"],
  params: [
    {
      kind: "enum",
      id: "light",
      label: "Light",
      group: "Shape",
      description: "As you reach it, the band goes dark except for the sentence and the button. Always lit, it stands like that from the start.",
      drives: { attr: "data-xpui-light" },
      default: "reach",
      options: [
        { value: "reach", label: "As you reach it" },
        { value: "lit", label: "Always lit" },
      ],
    },
  ],
  presets: [{ id: "lit", title: "Always lit", values: { light: "lit" } }],
  markup: (root) =>
    html`<div ${root} data-xpui-ground="light">${callToActionInside({ sentence: "Your first draft takes about ten minutes.", label: "Start a draft" })}</div>`,
});
