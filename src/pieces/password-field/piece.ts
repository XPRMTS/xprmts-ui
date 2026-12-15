import { definePiece, html } from "../../core/index.ts";
import { passwordInside } from "./markup.ts";

export const piece = definePiece({
  name: "password-field",
  title: "Password field",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "password-field.css", module: "password-field.ts" },
  uses: ["button", "form-field", "text-input"],
  params: [
    {
      kind: "enum",
      id: "kind",
      label: "Kind",
      group: "State",
      description: "A new password has rules that tick off as they are met. A current one is for someone who knows it, and has none.",
      drives: { attr: "data-xpui-kind" },
      default: "new",
      options: [
        { value: "new", label: "New password" },
        { value: "current", label: "Current password" },
      ],
    },
  ],
  presets: [{ id: "current", title: "Current password", values: { kind: "current" } }],
  markup: (root, { kind }) => html`<div ${root}>${passwordInside({ id: "xpui-password-field-input", kind: kind as "new" | "current" })}</div>`,
});
