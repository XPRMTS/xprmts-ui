import { definePiece, html } from "../../core/index.ts";
import { defaults } from "./load-more.ts";
import { loadMoreInside } from "./markup.ts";
import { BATCH, sample } from "./samples.ts";

export const piece = definePiece({
  name: "load-more",
  title: "Load more",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "load-more.css", module: "load-more.ts" },
  uses: ["button"],
  params: [
    {
      kind: "number",
      id: "total",
      label: "How many in all",
      group: "List",
      description: "The count says how far you are of this many. At the end the button rests.",
      drives: { option: "total" },
      default: defaults.total,
      min: 1,
      max: 1000,
      step: 1,
    },
  ],
  presets: [
    { id: "short", title: "A short list", values: { total: 20 } },
    { id: "all", title: "All shown", values: { total: BATCH } },
  ],
  markup: (root, { total }) =>
    html`<section ${root} aria-label="Studies">${loadMoreInside({ total, rows: Array.from({ length: Math.min(BATCH, total) }, (_, i) => sample(i + 1)) })}</section>`,
});
