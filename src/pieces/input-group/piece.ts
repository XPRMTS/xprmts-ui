import { definePiece, html } from "../../core/index.ts";
import { inputGroupInside } from "./markup.ts";

export const piece = definePiece({
  name: "input-group",
  title: "Input group",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "input-group.css", module: "input-group.ts" },
  uses: ["button", "form-field"],
  params: [
    {
      kind: "enum",
      id: "joined",
      label: "Joined",
      group: "Shape",
      description: "What is attached to the text field: a button that copies what is in it, a word in front of it, or a word behind it. All of them are one surface with the field.",
      drives: { attr: "data-xpui-joined" },
      default: "button",
      options: [
        { value: "button", label: "Copy button" },
        { value: "prefix", label: "Word in front" },
        { value: "suffix", label: "Word behind" },
      ],
    },
  ],
  presets: [
    { id: "website", title: "Website", values: { joined: "prefix" } },
    { id: "weight", title: "Weight", values: { joined: "suffix" } },
  ],
  markup: (root, { joined }) =>
    html`<div ${root}>${
      joined === "prefix"
        ? inputGroupInside({ id: "xpui-input-group-site", label: "Website", name: "site", help: "Without the https://.", start: "https://", input: { inputmode: "url", placeholder: "yourname.com", autocomplete: "url" } })
        : joined === "suffix"
          ? inputGroupInside({ id: "xpui-input-group-weight", label: "Weight", name: "weight", help: "In kilograms, with a point for parts.", end: "kg", input: { inputmode: "decimal", pattern: String.raw`\d+([.,]\d+)?`, placeholder: "0.0", value: "4.2" } })
          : inputGroupInside({ id: "xpui-input-group-invite", label: "Invite link", name: "invite", help: "Anyone with the link can join.", copy: "Copy invite link", input: { readonly: "", value: "https://xprmts.example/join/k7q2-mbd4" } })
    }</div>`,
});
