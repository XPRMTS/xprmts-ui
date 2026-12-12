import { attributes, definePiece, html } from "../../core/index.ts";

/** Sheets of coloured paper, laid over each other. A drawn stand-in: your own picture goes in its place. */
const SHEETS = [
  ["0,0 620,0 470,800 0,800", "#f0a63a"],
  ["380,0 1200,0 1200,360 300,470", "#e2553d"],
  ["690,360 1200,270 1200,800 560,800", "#3f66d8"],
  ["0,520 760,400 900,800 0,800", "#c9447f"],
  ["830,430 1200,330 1200,800 780,800", "#3aa58b"],
] as const;

const drawing = html`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><style>polygon{mix-blend-mode:multiply}</style><path d="M0 0h1200v800H0z" fill="${"#f2e9dc"}"/>${SHEETS.map(
  ([points, color]) => html`<polygon points="${points}" fill="${color}"/>`,
)}</svg>`;

const picture = {
  src: `data:image/svg+xml,${encodeURIComponent(drawing.toString())}`,
  alt: "Overlapping sheets of orange, red, blue, pink and green paper",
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
      label: "Words",
      group: "Shape",
      description: "Where the words stand. Beside turns into below where there is no room.",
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
      description: "An edge and a ground of its own. Without it the picture stands free.",
      drives: { attr: "data-xpui-box" },
      default: false,
    },
    {
      kind: "number",
      id: "width",
      label: "Width",
      group: "Shape",
      description: "The widest it gets. Two of these when the words stand beside.",
      drives: { css: "--xpui-card-width" },
      default: 400,
      min: 240,
      max: 640,
      step: 10,
      unit: "px",
    },
    {
      kind: "number",
      id: "spill",
      label: "Spill",
      group: "Light",
      description: "How far the picture's colour reaches past its edge.",
      drives: { css: "--xpui-card-spill" },
      default: 26,
      min: 6,
      max: 60,
      step: 2,
      unit: "px",
    },
    {
      kind: "number",
      id: "strength",
      label: "Strength",
      group: "Light",
      description: "How strong the light is once the lamp has caught.",
      drives: { css: "--xpui-card-strength" },
      default: 1,
      min: 0.2,
      max: 1,
      step: 0.05,
    },
    {
      kind: "number",
      id: "catch",
      label: "Catches in",
      group: "Light",
      description: "How long the lamp flickers before it holds.",
      drives: { css: "--xpui-card-catch" },
      default: 420,
      min: 100,
      max: 1200,
      step: 20,
      unit: "ms",
    },
  ],
  presets: [
    { id: "free", title: "Free", values: {} },
    { id: "boxed", title: "Boxed", values: { box: true, spill: 16 } },
    { id: "beside", title: "Beside", values: { layout: "beside" } },
  ],
  markup: (root) => html`<article ${root}>
  <div class="xpui-card__work"><img ${attributes(picture)}></div>
  <div class="xpui-card__words">
    <h3 class="xpui-card__title"><a class="xpui-card__link" href="#card">Paper over paper</a></h3>
    <p class="xpui-card__text">Five sheets laid over each other, so every edge makes another colour.</p>
  </div>
</article>`,
});
