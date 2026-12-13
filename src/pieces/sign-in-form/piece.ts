import { definePiece, html } from "../../core/index.ts";
import { signInInside } from "./markup.ts";

export const piece = definePiece({
  name: "sign-in-form",
  title: "Sign-in form",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "sign-in-form.css", module: "sign-in-form.ts" },
  uses: ["button", "form-field"],
  params: [],
  markup: (root) => html`<form ${root} method="post" aria-label="Sign in">${signInInside({ title: "Sign in", button: "Sign in" })}</form>`,
});
