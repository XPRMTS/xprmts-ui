import { definePiece, html } from "../../core/index.ts";
import { articlesMarkup, samples } from "./markup.ts";

export const piece = definePiece({
  name: "article-grid", title: "Article grid", version: "1.0.0", linkVersion: 1,
  files: { css: "article-grid.css", module: "article-grid.ts" },
  uses: ["button", "copy-button", "card"],
  params: [
    {
      kind: "number",
      id: "count",
      label: "Articles",
      group: "Content",
      description: "How many articles the example shows, starting with the newest.",
      drives: { attr: "data-xpui-count" },
      default: 6, min: 1, max: 6, step: 1,
    },
    {
      kind: "enum",
      id: "form",
      label: "Form",
      group: "Shape",
      description: "On a card, the lead and the briefs stay in one column.",
      drives: { attr: "data-xpui-form" },
      default: "page",
      options: [
        { value: "page", label: "Page" },
        { value: "card", label: "Card" },
      ],
    },
  ],
  presets: [{ id: "card", title: "Card", values: { count: 3, form: "card" } }],
  markup: (root, { count, form }) => html`<section ${root}>
<h2 class="xpui-article-grid__heading">Sample articles</h2>
${articlesMarkup(samples.slice(0, count), { compact: form === "card" })}
</section>`,
});
