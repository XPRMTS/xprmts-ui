import { html, type Html } from "../../core/index.ts";

/** The words of the small scene the library shows the piece with. */
export const scene = {
  title: "Harbor loop",
  line: "Flat all the way. Out along the quay, back through the market.",
  rows: [
    { name: "Length", value: "4 km" },
    { name: "Time", value: "1 h 10" },
  ],
} as const;

/**
 * The parts of that scene: a title, a line and a list. Each is one part, and rises on its own, in this order. Any content works
 * the same way inside an `xpui-scroll-reveal`: its children are the parts.
 */
export function sceneMarkup(level: 2 | 3 | 4 | 5 | 6 = 3): Html {
  return html`<h${level} class="xpui-scroll-reveal__title">${scene.title}</h${level}>
  <p class="xpui-scroll-reveal__line">${scene.line}</p>
  <ul class="xpui-scroll-reveal__rows">
  ${scene.rows.map(({ name, value }) => html`  <li><span>${name}</span><span>${value}</span></li>\n  `)}</ul>`;
}
