import { definePiece } from "../../core/index.ts";
import { namesTag, pagesTag } from "./markup.ts";

const SECTIONS = ["Overview", "Files", "People", "Calendar", "Messages", "Tasks", "Notes", "Photos", "Music", "Maps", "Weather", "Contacts", "Bookmarks", "Downloads", "Settings", "Help", "About"];
const names = SECTIONS.map((label) => ({ label, href: `#${label.toLowerCase()}` }));

// How many pages there are and which one you are on is said by the links, so a server that writes them anew says it once. The
// two attributes these settings leave on the root are read by nobody: `data-xpui-page` and `data-xpui-pages` would win over the links.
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
      description: "How many there are. Past 24, each blade stands for several, and sliding inside one runs through them. Type the number for an exact one.",
      drives: { attr: "data-xpui-shows-pages" },
      default: 24,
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
      drives: { attr: "data-xpui-shows-page" },
      default: 7,
      min: 1,
      max: 999,
      step: 1,
    },
    {
      kind: "enum",
      id: "says",
      label: "On the blades",
      group: "Pages",
      description: "Numbers, or names for a row of sections. Names that don't fit can be swiped.",
      drives: { option: "says" },
      default: "numbers",
      options: [
        { value: "numbers", label: "Numbers" },
        { value: "names", label: "Names" },
      ],
    },
    {
      kind: "enum",
      id: "layout",
      label: "Layout",
      group: "Style",
      description: "Beside the row from 560px on, or always below it. Under a thumb it is always below.",
      drives: { attr: "data-xpui-layout" },
      default: "compact",
      options: [
        { value: "compact", label: "Compact" },
        { value: "wide", label: "Full width" },
        { value: "large", label: "Large" },
      ],
    },
    {
      kind: "number",
      id: "rise",
      label: "Rise",
      group: "Style",
      description: "How far the blade under the pointer stands up. Under a thumb it stands higher, so you can read it.",
      drives: { css: "--xpui-pagination-rise" },
      default: 8,
      min: 0,
      max: 16,
      step: 1,
      unit: "px",
    },
  ],
  presets: [
    { id: "compact", title: "Compact", values: {} },
    { id: "large", title: "Large", values: { layout: "large" } },
    { id: "names", title: "With names", values: { says: "names", page: 2 } },
    { id: "few", title: "A few pages", values: { pages: 5, page: 2 } },
  ],
  markup: (root, { page, pages, says }) => (says === "names" ? namesTag(root, "Sections", { names, page }) : pagesTag(root, "Pages", { page, pages })),
});
