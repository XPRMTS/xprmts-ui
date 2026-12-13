import { definePiece, html } from "../../core/index.ts";
import { everyIcon } from "../../icons/all.ts";
import { allMarkup, cardMarkup, oneMarkup, titleOf } from "./markup.ts";

export const piece = definePiece({
  name: "icon-set",
  title: "Icon set",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "icon-set.css", module: "icon-set.ts" },
  params: [
    {
      kind: "enum",
      id: "shows",
      label: "Shows",
      group: "Set",
      description: "Twelve of them, as on the start page; every one with its name; or the one icon a page copies.",
      drives: { attr: "data-xpui-shows" },
      default: "card",
      options: [
        { value: "card", label: "Twelve" },
        { value: "all", label: "All, with names" },
        { value: "one", label: "One icon" },
      ],
    },
    {
      kind: "enum",
      id: "icon",
      label: "Icon",
      group: "Set",
      description: "Choose an icon. If the twelve do not include it, it takes the last place.",
      drives: { attr: "data-xpui-icon-name" },
      default: "arrow-right",
      options: everyIcon.map(({ name }) => ({ value: name, label: titleOf(name) })),
    },
    {
      kind: "number",
      id: "size",
      label: "Size",
      group: "Set",
      description: "Width and height. The shapes grow with it.",
      drives: { css: "--xpui-icon-set-size" },
      default: 24,
      min: 16,
      max: 32,
      step: 4,
      unit: "px",
    },
  ],
  presets: [
    { id: "all", title: "All, with names", values: { shows: "all", size: 20 } },
    { id: "one", title: "One icon", values: { shows: "one", size: 16 } },
  ],
  markup: (root, { shows, icon, size }) =>
    shows === "one"
      ? html`<span ${root}>${oneMarkup(String(icon), Number(size))}</span>`
      : html`<div ${root}>${shows === "all" ? allMarkup(Number(size)) : cardMarkup(Number(size), String(icon))}</div>`,
});
