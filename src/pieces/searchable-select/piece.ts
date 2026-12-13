import { definePiece } from "../../core/index.ts";
import { searchableTag } from "./markup.ts";
import { papers } from "./papers.ts";
import { defaults } from "./searchable-select.ts";

export const piece = definePiece({
  name: "searchable-select",
  title: "Searchable select",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "searchable-select.css", module: "searchable-select.ts" },
  uses: ["button", "form-field"],
  params: [
    {
      kind: "enum",
      id: "entries",
      label: "Rows",
      group: "Content",
      description: "A few rows, or a long list. It stays as quick with five hundred.",
      drives: { attr: "data-xpui-entries" },
      default: "120",
      options: [
        { value: "8", label: "Eight" },
        { value: "120", label: "120" },
        { value: "500", label: "500" },
      ],
    },
    {
      kind: "enum",
      id: "side",
      label: "Opens",
      group: "Place",
      description: "It turns to the other side by itself where there is more room.",
      drives: { option: "side" },
      default: defaults.side,
      options: [
        { value: "below", label: "Below" },
        { value: "above", label: "Above" },
      ],
    },
    {
      kind: "bool",
      id: "stands",
      label: "Stands open",
      group: "Place",
      description: "The list is open from the start, in a place of its own on the page. Once closed, it opens over the page.",
      drives: { attr: "data-xpui-stands" },
      default: false,
    },
  ],
  presets: [
    { id: "many", title: "Many rows", values: {} },
    { id: "few", title: "Eight rows", values: { entries: "8" } },
    { id: "long", title: "Five hundred", values: { entries: "500" } },
    { id: "open", title: "Standing open", values: { stands: true } },
  ],
  markup: (root, { entries, stands, side }) =>
    searchableTag(root, {
      id: "xpui-searchable-select-paper",
      name: "paper",
      label: "Paper",
      placeholder: "Search papers",
      options: papers(Number(entries)),
      nothing: "No paper called",
      again: "Show all papers",
      missing: "Choose a paper.",
      stands: stands ? (side as "below" | "above") : undefined,
    }),
});
