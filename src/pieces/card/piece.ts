import { attributes, definePiece, html } from "../../core/index.ts";

/** A drawn stand-in: your own picture goes in its place. */
const SCENE = [
  ["M0 0h1200v800H0z", "#f3a046"],
  ["M690 330a130 130 0 1 0 260 0a130 130 0 1 0-260 0z", "#fde3ae"],
  ["M0 400Q250 190 520 380T1200 300V800H0z", "#e0567a"],
  ["M0 520Q200 380 480 500T1200 450V800H0z", "#8a3f9e"],
  ["M0 620Q300 570 600 620T1200 600V800H0z", "#2f6fe0"],
] as const;

const drawing = html`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800">${SCENE.map(
  ([path, color]) => html`<path d="${path}" fill="${color}"/>`,
)}</svg>`;

const picture = {
  src: `data:image/svg+xml,${encodeURIComponent(drawing.toString())}`,
  alt: "A low sun over pink and purple hills and a blue lake",
  width: "1200",
  height: "800",
  draggable: "false",
};

export const piece = definePiece({
  name: "card",
  title: "Card",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "card.css", module: "card.ts" },
  params: [
    {
      kind: "enum",
      id: "layout",
      label: "Text",
      group: "Shape",
      description: "Below the picture or beside it. Where there is no room beside, it goes below.",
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
      label: "Box",
      group: "Shape",
      description: "An edge and a background around the whole card.",
      drives: { attr: "data-xpui-box" },
      default: false,
    },
    {
      kind: "number",
      id: "width",
      label: "Width",
      group: "Shape",
      description: "The widest it gets. Twice this when the text is beside.",
      drives: { css: "--xpui-card-width" },
      default: 400,
      min: 240,
      max: 640,
      step: 10,
      unit: "px",
    },
    {
      kind: "number",
      id: "glow",
      label: "Glow size",
      group: "Glow",
      description: "How far the picture's colour reaches past its edge.",
      drives: { css: "--xpui-card-glow" },
      default: 26,
      min: 6,
      max: 60,
      step: 2,
      unit: "px",
    },
    {
      kind: "number",
      id: "strength",
      label: "Glow strength",
      group: "Glow",
      description: "How bright the picture's colours show behind it.",
      drives: { css: "--xpui-card-strength" },
      default: 1,
      min: 0.2,
      max: 1,
      step: 0.05,
    },
    {
      kind: "number",
      id: "time",
      label: "Fades in",
      group: "Glow",
      description: "How long it takes to light up.",
      drives: { css: "--xpui-card-time" },
      default: 1,
      min: 0.25,
      max: 3,
      step: 0.05,
    },
  ],
  presets: [
    { id: "plain", title: "Plain", values: {} },
    { id: "boxed", title: "Boxed", values: { box: true, glow: 16 } },
  ],
  markup: (root) => html`<article ${root}>
  <div class="xpui-card__work"><img ${attributes(picture)}></div>
  <div class="xpui-card__words">
    <h3 class="xpui-card__title"><a class="xpui-card__link" href="#card">Weekend plans</a></h3>
    <p class="xpui-card__text">A slow walk, then lunch by the lake.</p>
  </div>
</article>`,
});
