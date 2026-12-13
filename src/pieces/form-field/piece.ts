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
      description: "Says so beside the label, and lets the form go without it.",
      drives: { attr: "data-xpui-optional" },
      default: false,
    },
    {
      kind: "enum",
      id: "size",
      label: "Size",
      group: "Shape",
      description: "Small is 36px high, like the small segmented switch, and 44px where a thumb has to hit it.",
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
      description: "Hidden is for a row where the page has its own name beside the field. A screen reader still hears the label.",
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
