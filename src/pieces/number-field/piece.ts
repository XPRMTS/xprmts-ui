import { definePiece, html } from "../../core/index.ts";
import { numberFieldInside, rangeAttributes } from "./markup.ts";

export const piece = definePiece({
  name: "number-field",
  title: "Number field",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "number-field.css", module: "number-field.ts" },
  uses: ["button", "form-field", "rolling-number"],
  params: [
    {
      kind: "bool",
      id: "comma",
      label: "Decimal comma",
      group: "Language",
      description: "Writes the number as a German page would: 12,5. The form still sends 12.5.",
      drives: { attr: "data-xpui-comma" },
      default: false,
    },
  ],
  markup: (root, { comma }) =>
    html`<div ${root} ${rangeAttributes({ min: 10, max: 30, step: 0.5 })} ${comma ? html`lang="de"` : ""}>${numberFieldInside({ id: "xpui-number-width", label: "Print width", name: "width", value: 12.5, min: 10, max: 30, step: 0.5, unit: "cm", lang: comma ? "de" : "en", help: "Drag sideways on the number, or type." })}</div>`,
});
