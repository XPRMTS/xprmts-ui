import { definePiece, html } from "../../core/index.ts";
import { sectionTitleInside } from "./markup.ts";

export const piece = definePiece({
  name: "section-title",
  title: "Section title",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "section-title.css", module: "section-title.ts" },
  params: [
    {
      kind: "bool",
      id: "number",
      label: "Number",
      group: "Shape",
      description: "The section's number, which links to its own address.",
      drives: { attr: "data-xpui-number" },
      default: true,
    },
    {
      kind: "bool",
      id: "lead",
      label: "Lead",
      group: "Shape",
      description: "One sentence under the title.",
      drives: { attr: "data-xpui-lead" },
      default: true,
    },
    {
      kind: "enum",
      id: "level",
      label: "Heading level",
      group: "Shape",
      description: "Which heading it is in the page's outline.",
      drives: { attr: "data-xpui-level" },
      default: "2",
      options: [
        { value: "2", label: "h2" },
        { value: "3", label: "h3" },
        { value: "4", label: "h4" },
      ],
    },
  ],
  presets: [{ id: "plain", title: "Only the title", values: { number: false, lead: false } }],
  markup: (root, { number, lead, level }) =>
    html`<div ${root}>${sectionTitleInside({
      title: "How the archive is sorted, box by box",
      id: "archive-sorted",
      level: Number(level) as 2 | 3 | 4,
      ...(number && { number: "02" }),
      ...(lead && { lead: "Each box is labeled by year, then by month." }),
    })}</div>`,
});
