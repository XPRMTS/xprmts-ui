import { attributes, definePiece, html, type Html } from "../../core/index.ts";
import { pictureInside } from "./markup.ts";

export const piece = definePiece({
  name: "picture-frame",
  title: "Picture frame",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "picture-frame.css", module: "picture-frame.ts" },
  params: [
    {
      kind: "enum",
      id: "shape",
      label: "Shape",
      group: "Shape",
      description: "The room that is kept for the picture. All of the picture is always seen.",
      drives: { attr: "data-xpui-shape" },
      default: "wide",
      options: [
        { value: "wide", label: "Wide, 4 to 3" },
        { value: "square", label: "Square" },
        { value: "tall", label: "Tall, 3 to 4" },
      ],
    },
    {
      kind: "bool",
      id: "caption",
      label: "Caption",
      group: "Shape",
      description: "A line below the picture, on the same surface.",
      drives: { attr: "data-xpui-caption" },
      default: true,
    },
  ],
  presets: [
    { id: "square", title: "Square", values: { shape: "square" } },
    { id: "tall", title: "Tall", values: { shape: "tall" } },
    { id: "bare", title: "Without a caption", values: { caption: false } },
  ],
  markup: (root, { shape, caption }) => {
    const [width, height] = { wide: [400, 300], square: [300, 300], tall: [300, 400] }[shape as "wide" | "square" | "tall"] as [number, number];
    return html`<figure ${root}>${pictureInside({ src: shapes(width, height), alt: "A circle above a low hill", width, height, ...(caption && { caption: "Circle above a hill" }) })}</figure>`;
  },
});

/** A stand-in for a picture, of plain shapes. */
function shapes(width: number, height: number): string {
  const paint = (fill: string): Html => attributes({ fill });
  const drawing = html`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><path ${paint("lightsteelblue")} d="M0 0h${width}v${height}H0z"/><circle ${paint("white")} cx="${width * 0.64}" cy="${height * 0.4}" r="${height * 0.17}"/><path ${paint("slateblue")} d="M0 ${height * 0.78}Q${width * 0.4} ${height * 0.5} ${width} ${height * 0.74}V${height}H0z"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(drawing.toString())}`;
}
