import { definePiece, html } from "../../core/index.ts";
import { steadyCard, steadyWords } from "./markup.ts";

export const piece = definePiece({
  name: "steady-phone-height",
  title: "Steady phone height",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "steady-phone-height.css", module: "steady-phone-height.ts" },
  params: [
    {
      kind: "enum",
      id: "fill",
      label: "Fill",
      group: "Height",
      description:
        "At least one screen and as tall as what is inside; exactly one screen; or a fixed backdrop that has to reach the bottom of the screen also when the browser's bar is gone.",
      drives: { attr: "data-xpui-fill" },
      default: "least",
      options: [
        { value: "least", label: "At least one screen" },
        { value: "exact", label: "Exactly one screen" },
        { value: "cover", label: "Backdrop to the bottom" },
      ],
    },
    {
      kind: "number",
      id: "share",
      label: "Share",
      group: "Height",
      description: "How much of a screen the section is. 1 is a whole one.",
      drives: { css: "--xpui-steady-phone-height-share" },
      default: 1,
      min: 0.5,
      max: 1,
      step: 0.05,
    },
    {
      kind: "number",
      id: "room",
      label: "Room",
      group: "Height",
      description: "Taken off the height for a bar of the page's own, such as a header that stays.",
      drives: { css: "--xpui-steady-phone-height-room" },
      default: 0,
      min: 0,
      max: 160,
      step: 4,
      unit: "px",
    },
    {
      kind: "enum",
      id: "view",
      label: "Shows",
      group: "Height",
      description: "The section, or the picture on the library's start page: two halves of one phone page. The picture is not for a page of yours.",
      drives: { attr: "data-xpui-view" },
      default: "section",
      options: [
        { value: "section", label: "The section" },
        { value: "card", label: "Start page card" },
      ],
    },
  ],
  presets: [
    { id: "exact", title: "Exactly one screen", values: { fill: "exact" } },
    { id: "cover", title: "Backdrop to the bottom", values: { fill: "cover" } },
    { id: "card", title: "Start page card", values: { view: "card" } },
  ],
  markup: (root, { view }) => (view === "card" ? html`<div ${root} aria-hidden="true">${steadyCard()}</div>` : html`<section ${root}>${steadyWords()}</section>`),
});
