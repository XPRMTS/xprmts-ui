import { definePiece, html } from "../../core/index.ts";
import { defaults } from "./sidebar.ts";

const groups = [
  {
    name: "Prints",
    links: [
      ["Artwork", "#artwork", "M2 2.5h12v11H2zM2 11l4-4 3 3 2-2 3 3M10.5 5.5h.1"],
      ["Proofs", "#proofs", "M3 1.5h7L13 5v9.5H3zM10 1.5V5h3M5.5 9.5l1.6 1.6 3.4-3.4"],
      ["Editions", "#editions", "M1.5 5 8 1.75 14.5 5 8 8.25zM1.5 8.2 8 11.45l6.5-3.25M1.5 11.4 8 14.65l6.5-3.25"],
    ],
  },
  {
    name: "Storage",
    links: [
      ["Archive", "#archive", "M1.5 2h13v3h-13zM3 5v8.5h10V5M6.5 8h3"],
      ["Bin", "#bin", "M2 4h12M6 4V2h4v2M3.5 4l.8 10h7.4l.8-10M6.5 7v4M9.5 7v4"],
    ],
  },
] as const;

// The head is a row like the others, and pressing it folds the sidebar. Without JavaScript it is only the name.
const fold = html`<button class="xpui-sidebar__link xpui-sidebar__fold" type="button" disabled aria-label="Print room sidebar" aria-expanded="true" aria-controls="xpui-sidebar-pages">
    <svg class="xpui-sidebar__sign xpui-sidebar__symbol" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 2.5h13v11h-13zM6 2.5v11"/></svg>
    <span class="xpui-sidebar__word" aria-hidden="true">Print room</span>
  </button>`;

// The tooltip's usual tools are buttons. Here the links themselves take that role.
const pages = groups.map(({ name, links }) => html`<ul class="xpui-sidebar__list" role="list" aria-label="${name}">${links.map(([label, href, path]) =>
  html`<li><a class="xpui-sidebar__link xpui-tooltip__tool" href="${href}" aria-label="${label}" ${href === "#artwork" ? html`aria-current="page"` : ""}>
    <svg class="xpui-sidebar__sign" viewBox="0 0 16 16" aria-hidden="true"><path d="${path}"/></svg>
    <span class="xpui-sidebar__word" aria-hidden="true">${label}</span>
  </a></li>`)}</ul>`);

export const piece = definePiece({
  name: "sidebar",
  title: "Sidebar",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "sidebar.css", module: "sidebar.ts" },
  uses: ["tooltip"],
  params: [
    {
      kind: "bool",
      id: "folded",
      label: "Start folded",
      group: "State",
      description: "Show just the signs until someone opens the sidebar.",
      drives: { option: "folded" },
      default: defaults.folded,
    },
  ],
  presets: [{ id: "folded", title: "Signs only", values: { folded: true } }],
  markup: (root) => html`<nav ${root} aria-label="Print room">
    <div class="xpui-sidebar__room">
      <span class="xpui-sidebar__here" aria-hidden="true"></span>
      <div class="xpui-tooltip xpui-sidebar__pages" id="xpui-sidebar-pages">
        <div class="xpui-sidebar__rows">${fold}${pages}</div>
        <span class="xpui-tooltip__plate" id="xpui-sidebar-tip" role="tooltip" popover="manual"><span class="xpui-tooltip__body"><span class="xpui-tooltip__word"></span><kbd class="xpui-tooltip__key" aria-hidden="true"></kbd></span></span>
      </div>
      <span class="xpui-sidebar__over" aria-hidden="true"><span class="xpui-sidebar__fill"></span></span>
    </div>
  </nav>`,
});
