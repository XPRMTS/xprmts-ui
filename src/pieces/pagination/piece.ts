import { attributes, definePiece, html } from "../../core/index.ts";
import { figures } from "./figures.ts";
import { defaults } from "./pagination.ts";

const arrow = (path: string) => html`<svg viewBox="0 0 20 20" aria-hidden="true"><path ${attributes({ d: path })}/></svg>`;

export const piece = definePiece({
  name: "pagination",
  title: "Pagination",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "pagination.css", module: "pagination.ts" },
  params: [
    {
      kind: "number",
      id: "pages",
      label: "Pages",
      group: "Pages",
      description: "How many there are.",
      drives: { option: "pages" },
      default: defaults.pages,
      min: 2,
      max: 999,
      step: 1,
    },
    {
      kind: "number",
      id: "page",
      label: "Starts on",
      group: "Pages",
      description: "The page it opens with. Past the last one, it opens with the last one.",
      drives: { option: "page" },
      default: defaults.page,
      min: 1,
      max: 999,
      step: 1,
    },
    {
      kind: "bool",
      id: "zeros",
      label: "Leading zeros",
      group: "Pages",
      description: "Writes 7 of 24 as 07, so nothing moves as the number grows.",
      drives: { option: "zeros" },
      default: defaults.zeros,
    },
    {
      kind: "enum",
      id: "frame",
      label: "Frame",
      group: "Style",
      description: "Around the number you can type, around all of it, or only a line under the number.",
      drives: { attr: "data-xpui-frame" },
      default: "number",
      options: [
        { value: "number", label: "Number" },
        { value: "one", label: "All of it" },
        { value: "none", label: "Line" },
      ],
    },
    {
      kind: "enum",
      id: "size",
      label: "Size",
      group: "Style",
      description: "Small looks smaller and still takes a whole finger.",
      drives: { attr: "data-xpui-size" },
      default: "medium",
      options: [
        { value: "small", label: "Small" },
        { value: "medium", label: "Medium" },
        { value: "large", label: "Large" },
      ],
    },
    {
      kind: "number",
      id: "time",
      label: "Roll time",
      group: "Style",
      description: "How long the figures take to roll over. The page has already changed by then.",
      drives: { css: "--xpui-pagination-time" },
      default: 1,
      min: 0.25,
      max: 3,
      step: 0.05,
    },
  ],
  presets: [
    { id: "number", title: "Plain", values: {} },
    { id: "framed", title: "Framed", values: { frame: "one" } },
    { id: "line", title: "Small", values: { frame: "none", size: "small" } },
  ],
  markup: (root, { pages, page: asked, zeros }) => {
    const page = Math.min(asked, pages);
    const step = (by: -1 | 1, name: string, path: string) =>
      html`<button class="xpui-pagination__step" type="submit" name="step" value="${by}" aria-label="${name}" aria-disabled="${String(page + by < 1 || page + by > pages)}">${arrow(path)}</button>`;
    return html`<nav ${root} aria-label="Pages"><form class="xpui-pagination__form">
  <button type="submit" hidden>Go to the page</button>
  ${step(-1, "Previous page", "M12 4.5 6.5 10l5.5 5.5")}
  <span class="xpui-pagination__count">
    <span class="xpui-pagination__field"><input class="xpui-pagination__page" style="--xpui-pagination-figures: ${String(pages).length}" type="text" inputmode="numeric" name="page" value="${figures(page, pages, zeros)}" autocomplete="off" aria-label="Page, 1 to ${pages}"></span>
    <span class="xpui-pagination__all">of <b>${pages}</b></span>
  </span>
  ${step(1, "Next page", "M8 4.5 13.5 10 8 15.5")}
  <span class="xpui-pagination__said" role="status"></span>
</form></nav>`;
  },
});
