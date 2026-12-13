import { definePiece, html } from "../../core/index.ts";
import { sampleOutlines } from "./marks.ts";
import { logoPlaces } from "./markup.ts";

/** The sample marks' own colors, for a light ground and a dark one: on their place 4.6 to 6.5 to 1 light, 6.3 to 9 dark. */
const colors: Readonly<Record<string, readonly [string, string]>> = {
  Quarrow: ["#1f7a4d", "#4fc98a"],
  Odvine: ["#6b3fd1", "#a98bff"],
  Tolvey: ["#c4511a", "#ff8a4c"],
  Tamsel: ["#0f6c9e", "#4fb3e8"],
  Ostrel: ["#c0283a", "#ff6b7a"],
  Bellwyn: ["#8a6a00", "#e0b52e"],
};

export const sampleMarks = sampleOutlines.map(({ name, d }) => ({ name, d, light: colors[name]![0], dark: colors[name]![1] }));

export const piece = definePiece({
  name: "logo-row",
  title: "Logo row",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "logo-row.css", module: "logo-row.ts" },
  params: [],
  markup: (root) => html`<ul ${root} aria-label="Sample marks">${logoPlaces(sampleMarks.map((mark) => ({ ...mark, href: `/work/${mark.name.toLowerCase()}` })))}</ul>`,
});
