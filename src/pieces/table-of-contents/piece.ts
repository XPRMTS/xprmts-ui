import { definePiece, html } from "../../core/index.ts";

export const piece = definePiece({
  name: "table-of-contents",
  title: "Table of contents",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "table-of-contents.css", module: "table-of-contents.ts" },
  params: [],
  presets: [{ id: "chapters", title: "Chapters", values: {} }],
  markup: (root) => html`<nav ${root} aria-label="Contents">
  <ol class="xpui-table-of-contents__list">
    <li><a href="#before">Before you begin</a></li>
    <li><a href="#paper">Choosing a paper</a></li>
    <li><a href="#type">Setting the type</a></li>
    <li><a href="#proof">Proofing, and why it takes two readers</a></li>
  </ol>
  <p class="xpui-table-of-contents__left" hidden></p>
</nav>`,
});
