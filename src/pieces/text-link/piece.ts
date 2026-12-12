import { definePiece, html } from "../../core/index.ts";
import { textLinkMarkup } from "./markup.ts";

export const piece = definePiece({
  name: "text-link",
  title: "Text link",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "text-link.css", module: "text-link.ts" },
  params: [
    {
      kind: "enum",
      id: "leads",
      label: "Leads",
      group: "Link",
      description: "The straight arrow stays on this site, the one that turns up leaves it.",
      drives: { attr: "data-xpui-leads" },
      default: "here",
      options: [
        { value: "here", label: "To a page here" },
        { value: "away", label: "To another site" },
      ],
    },
    {
      kind: "enum",
      id: "place",
      label: "Place",
      group: "Link",
      description: "In a sentence it takes the type around it. Alone, it is tall enough for a finger and runs on into an arrow.",
      drives: { attr: "data-xpui-place" },
      default: "sentence",
      options: [
        { value: "sentence", label: "In a sentence" },
        { value: "alone", label: "Alone" },
      ],
    },
    {
      kind: "color",
      id: "line",
      label: "Line colour",
      group: "Line",
      description: "The line under the words, and the arrow.",
      drives: { css: "--xpui-text-link-line" },
      default: "lit",
    },
  ],
  presets: [
    { id: "sentence", title: "In a sentence", values: {} },
    { id: "alone", title: "Alone", values: { place: "alone" } },
    { id: "away", title: "Leaves the site", values: { place: "alone", leads: "away" } },
  ],
  markup: (root, { leads, place }) => {
    const away = leads === "away";
    if (place === "alone") {
      return textLinkMarkup(root, away ? { words: "Open the map", href: "https://www.openstreetmap.org", leads } : { words: "See all messages", href: "#messages", leads });
    }
    return away
      ? html`<p class="xpui-text-link__sentence">You will find us ${textLinkMarkup(root, { words: "on the map", href: "https://www.openstreetmap.org", leads })} any day.</p>`
      : html`<p class="xpui-text-link__sentence">We pack it tomorrow. You can ${textLinkMarkup(root, { words: "change the address", href: "#address", leads })} until then.</p>`;
  },
});
