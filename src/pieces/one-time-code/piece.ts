import { definePiece, html } from "../../core/index.ts";
import { codeInside } from "./markup.ts";

export const piece = definePiece({
  name: "one-time-code",
  title: "One-time code",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "one-time-code.css", module: "one-time-code.ts" },
  uses: ["form-field"],
  params: [
    {
      kind: "number",
      id: "places",
      label: "Places",
      group: "Code",
      description: "How many signs the code has.",
      drives: { css: "--xpui-one-time-code-places" },
      default: 6,
      min: 4,
      max: 8,
      step: 1,
    },
    {
      kind: "enum",
      id: "kind",
      label: "Takes",
      group: "Code",
      description: "Digits only, or digits and letters.",
      drives: { attr: "data-xpui-kind" },
      default: "digits",
      options: [
        { value: "digits", label: "Digits" },
        { value: "letters", label: "Digits and letters" },
      ],
    },
  ],
  presets: [
    { id: "four", title: "Four places", values: { places: 4 } },
    { id: "letters", title: "With letters", values: { places: 8, kind: "letters" } },
  ],
  markup: (root, { places, kind }) =>
    html`<div ${root}>${codeInside({
      id: "xpui-one-time-code-code",
      name: "code",
      label: "Code from your phone",
      help: "Type it, paste it, or let your phone fill it in.",
      places,
      kind: kind as "digits" | "letters",
      accepted: "Code accepted",
      missing: "Enter the code we sent you.",
      wrong: kind === "digits" ? `The code has ${places} digits.` : `The code has ${places} signs.`,
    })}</div>`,
});
