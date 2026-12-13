import { definePiece, html } from "../../core/index.ts";
import { answersMarkup, samples } from "./markup.ts";

export const piece = definePiece({
  name: "questions-answers",
  title: "Questions and answers",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "questions-answers.css", module: "questions-answers.ts" },
  params: [
    {
      kind: "number",
      id: "count",
      label: "Questions",
      group: "Content",
      description: "How many sample questions the list holds.",
      drives: { attr: "data-xpui-count" },
      default: 4,
      min: 1,
      max: 6,
      step: 1,
    },
    {
      kind: "number",
      id: "open",
      label: "Open first",
      group: "Content",
      description: "Which question stands open when the page comes, counted from 1. At 0 all of them are closed.",
      drives: { attr: "data-xpui-open" },
      default: 1,
      min: 0,
      max: 6,
      step: 1,
    },
  ],
  presets: [
    { id: "closed", title: "All closed", values: { open: 0 } },
    { id: "six", title: "Six questions", values: { count: 6 } },
  ],
  markup: (root, { count, open }) => html`<div ${root}>${answersMarkup(samples(Number(count)), { open: Number(open) - 1 })}</div>`,
});
