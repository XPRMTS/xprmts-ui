import { attributes, definePiece, html } from "../../core/index.ts";
import { emailInput, fieldInside } from "./markup.ts";

export const piece = definePiece({
  name: "form-field",
  title: "Form field",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "form-field.css", module: "form-field.ts" },
  params: [
    {
      kind: "bool",
      id: "optional",
      label: "Optional",
      group: "State",
      description: "Mark the field as optional and allow an empty value on submission.",
      drives: { attr: "data-xpui-optional" },
      default: false,
    },
    {
      kind: "enum",
      id: "size",
      label: "Size",
      group: "Shape",
      description: "Small controls are 36px high, increasing to 44px for touch input.",
      drives: { attr: "data-xpui-size" },
      default: "medium",
      options: [
        { value: "medium", label: "Medium" },
        { value: "small", label: "Small" },
      ],
    },
    {
      kind: "enum",
      id: "label",
      label: "Label",
      group: "Shape",
      description: "Hide the label visually when the row already has one. Keep the accessible name.",
      drives: { attr: "data-xpui-label" },
      default: "shown",
      options: [
        { value: "shown", label: "Shown" },
        { value: "hidden", label: "Hidden" },
      ],
    },
  ],
  presets: [
    { id: "optional", title: "Optional", values: { optional: true } },
    { id: "small", title: "Small", values: { size: "small" } },
  ],
  markup: (root, { optional }) =>
    html`<div ${root}>${fieldInside({
      id: "xpui-field-email",
      label: "Email",
      optional,
      help: "We only write about your order.",
      missing: "Enter your email address.",
      wrong: "Write it like anna@site.com.",
      control: (tie) => html`<input ${tie} ${attributes({ ...emailInput, name: "email", autocomplete: "email" })}>`,
    })}</div>`,
});
