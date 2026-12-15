import { definePiece, html } from "../../core/index.ts";
import { toggleRow } from "./markup.ts";

const days = [
  { label: "Mon", value: "mon", name: "Monday", on: true },
  { label: "Tue", value: "tue", name: "Tuesday", on: true },
  { label: "Wed", value: "wed", name: "Wednesday" },
  { label: "Thu", value: "thu", name: "Thursday", on: true },
  { label: "Fri", value: "fri", name: "Friday", on: true },
  { label: "Sat", value: "sat", name: "Saturday" },
  { label: "Sun", value: "sun", name: "Sunday" },
];

const letter = (sign: string, kind: string) => html`<span class="${`xpui-toggle-group__letter--${kind}`}">${sign}</span>`;
const looks = [
  { label: letter("B", "bold"), value: "bold", name: "Bold", on: true },
  { label: letter("U", "underline"), value: "underline", name: "Underline" },
  { label: letter("S", "strike"), value: "strike", name: "Strike through" },
];

export const piece = definePiece({
  name: "toggle-group",
  title: "Toggle group",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "toggle-group.css", module: "toggle-group.ts" },
  params: [
    {
      kind: "enum",
      id: "for",
      label: "For",
      group: "Content",
      description: "The days something repeats on, or how a text looks, with the text.",
      drives: { attr: "data-xpui-for" },
      default: "days",
      options: [
        { value: "days", label: "Days of the week" },
        { value: "text", label: "A text" },
      ],
    },
  ],
  presets: [{ id: "text", title: "For a text", values: { for: "text" } }],
  markup: (root, values) =>
    values.for === "text"
      ? html`<div ${root}>${toggleRow("text-look", "How the text looks", looks)}<p class="xpui-toggle-group__text">The doors open at seven.</p></div>`
      : html`<div ${root}>${toggleRow("repeats-on", "Repeats on", days)}</div>`,
});
