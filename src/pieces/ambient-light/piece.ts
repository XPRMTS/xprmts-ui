import { attributes, definePiece, html, type Html } from "../../core/index.ts";
import { glows, workInside, type Work } from "./markup.ts";

export const piece = definePiece({
  name: "ambient-light",
  title: "Ambient light",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "ambient-light.css", module: "ambient-light.ts" },
  params: [
    {
      kind: "enum",
      id: "paints",
      label: "Light",
      group: "Light",
      description: "Behind everything in its box, nowhere (the page uses the two colors itself), or the library's own card.",
      drives: { attr: "data-xpui-paints" },
      default: "box",
      options: [
        { value: "box", label: "In its box" },
        { value: "none", label: "Colors only" },
        { value: "card", label: "Start page card" },
      ],
    },
  ],
  presets: [
    { id: "box", title: "In its box", values: {} },
    { id: "colors", title: "Colors only", values: { paints: "none" } },
    { id: "card", title: "Start page card", values: { paints: "card" } },
  ],
  markup: (root, { paints }) =>
    html`<div ${root} data-xpui-pair>${paints === "none" ? "" : glows()}${paints === "card" ? workInside(rust, moss) : workInside(rust)}</div>`,
});

/**
 * Stand-ins for a work, of torn paper shapes: a collage in rust and ochre, and one in moss and teal. Pictures drawn here, so
 * the light can read them on any page.
 */
const collage = (sheet: string, big: string, strip: string): string => {
  const paint = (fill: string): Html => attributes({ fill });
  const drawing = html`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 200"><path ${paint(sheet)} d="M0 0h160v200H0z"/><path ${paint(big)} d="M14 46l20-6 9 4 24-8 18 5 22-7 17 6 22-4-3 21 5 18-6 26 4 22-7 19 3 24-24-3-17 5-26-6-19 4-23-5-9 4-3-23 5-21-4-27 6-18-5-22z"/><path ${paint(strip)} d="M-6 128l92-21 3 6 85-17 2 19-84 18-4-4-92 20z"/><path ${paint("#e7ddc9")} d="M96 28l38-4 3 31-7 2-30 3z"/><circle ${paint("#0b0b0c")} cx="52" cy="152" r="13"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(drawing.toString())}`;
};

const rust: Work = {
  src: collage("#241a15", "#b4532a", "#d29a3c"),
  alt: "A stand-in collage: torn rust and ochre paper on a dark sheet",
  name: "Torn paper, rust",
  width: 160,
  height: 200,
};

const moss: Work = {
  src: collage("#171f1a", "#5f7d3a", "#2f7f78"),
  alt: "A stand-in collage: torn moss and teal paper on a dark sheet",
  name: "Torn paper, moss",
  width: 160,
  height: 200,
};
