import { definePiece, html, type Html } from "../../core/index.ts";
import { buttonMarkup } from "../button/markup.ts";
import { choiceMarkup, chooseMarkup } from "./markup.ts";

const colours = [
  { value: "black-blue", name: "Black blue", accent: "black-blue" },
  { value: "teal", name: "Teal", accent: "teal" },
  { value: "berry", name: "Berry", accent: "berry" },
  { value: "graphite", name: "Graphite", accent: "graphite" },
] as const;

const choice = (root: Html): Html => html`<form ${root}>
  ${choiceMarkup({ legend: "Accent colour", field: "colour", colours, used: "black-blue" })}
  <div class="xpui-card__words">
    <h3 class="xpui-card__title">Accent colour</h3>
    <p class="xpui-card__text">Pull a colour across, then choose it.</p>
    <div class="xpui-card__foot">${chooseMarkup({ choose: "Choose", chosen: "Chosen", inUse: "In use", count: "{at} of {all}" })}</div>
  </div>
</form>`;

const words = (root: Html): Html => html`<article ${root}>
  <div class="xpui-card__words">
    <h3 class="xpui-card__title">Two changes are waiting</h3>
    <p class="xpui-card__text">Save them now, or take them back.</p>
    <div class="xpui-card__foot">${buttonMarkup({ label: "Take back", kind: "bare", size: "small" })}${buttonMarkup({ label: "Save", working: "Saving", done: "Saved", failed: "Try again", size: "small" })}</div>
  </div>
</article>`;

const link = (root: Html): Html => html`<article ${root}>
  <div class="xpui-card__words">
    <h3 class="xpui-card__title"><a class="xpui-card__link" href="#card"><span class="xpui-card__line">Weekend plans</span></a></h3>
    <p class="xpui-card__text">A slow walk, then lunch by the lake.</p>
  </div>
</article>`;

export const piece = definePiece({
  name: "card",
  title: "Card",
  version: "2.0.0",
  linkVersion: 1,
  files: { css: "card.css", module: "card.ts" },
  uses: ["button"],
  params: [
    {
      kind: "enum",
      id: "holds",
      label: "Holds",
      group: "Content",
      description: "A choice between a few colours, words with a button, or one link as large as the card.",
      drives: { attr: "data-xpui-holds" },
      default: "choice",
      options: [
        { value: "choice", label: "A choice" },
        { value: "words", label: "Words" },
        { value: "link", label: "A link" },
      ],
    },
    {
      kind: "enum",
      id: "layout",
      label: "Text",
      group: "Shape",
      description: "Below the colours or beside them. Where there is no room beside, it goes below.",
      drives: { attr: "data-xpui-layout" },
      default: "below",
      options: [
        { value: "below", label: "Below" },
        { value: "beside", label: "Beside" },
      ],
    },
    {
      kind: "bool",
      id: "box",
      label: "Panel",
      group: "Shape",
      description: "A line and a background around the whole card.",
      drives: { attr: "data-xpui-box" },
      default: true,
    },
    {
      kind: "number",
      id: "width",
      label: "Width",
      group: "Shape",
      description: "The widest it gets. Twice this when the text is beside.",
      drives: { css: "--xpui-card-width" },
      default: 340,
      min: 260,
      max: 560,
      step: 10,
      unit: "px",
    },
    {
      kind: "number",
      id: "height",
      label: "Colour height",
      group: "Shape",
      description: "How tall the row of colours is.",
      drives: { css: "--xpui-card-height" },
      default: 188,
      min: 120,
      max: 280,
      step: 4,
      unit: "px",
    },
  ],
  presets: [
    { id: "choice", title: "A choice", values: {} },
    { id: "beside", title: "Beside", values: { layout: "beside", width: 300, height: 168 } },
    { id: "words", title: "Words", values: { holds: "words" } },
    { id: "link", title: "A link", values: { holds: "link" } },
  ],
  markup: (root, { holds }) => ({ choice, words, link })[holds](root),
});
