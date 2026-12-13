import { definePiece, html } from "../../core/index.ts";
import { releaseBoards, SAMPLE_RELEASES } from "./markup.ts";

export const piece = definePiece({
  name: "release-notes",
  title: "Release notes",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "release-notes.css", module: "release-notes.ts" },
  params: [
    {
      kind: "number",
      id: "count",
      label: "Releases",
      group: "Content",
      description: "How many of the sample releases it shows, newest first.",
      drives: { attr: "data-xpui-count" },
      default: 4,
      min: 1,
      max: SAMPLE_RELEASES.length,
      step: 1,
    },
  ],
  presets: [{ id: "short", title: "Three releases", values: { count: 3 } }],
  markup: (root, { count }) =>
    html`<ol ${root} aria-label="Release notes, samples">${releaseBoards(SAMPLE_RELEASES.slice(0, Math.max(1, Math.round(Number(count)))))}</ol>`,
});
