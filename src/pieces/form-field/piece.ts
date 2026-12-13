import { definePiece, html } from "../../core/index.ts";
import { fieldInside } from "./markup.ts";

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
  ],
  presets: [{ id: "optional", title: "Optional", values: { optional: true } }],
  markup: (root, { optional }) =>
    html`<div ${root}>${fieldInside({
      id: "xpui-field-email",
      label: "Email",
      optional,
      help: "We only write about your order.",
      missing: "Enter your email address.",
      wrong: "Add the part after the @.",
      control: (tie) => html`<input ${tie} type="email" name="email" autocomplete="email">`,
    })}</div>`,
});
