import { definePiece, html } from "../../core/index.ts";
import { scrollAreaTag } from "./markup.ts";

const recordings = [
  ["Night bus", "3:18", "Market Street", "11:42 PM", "Stereo", "48 kHz", "96 MB"],
  ["Rain on glass", "2:47", "Kitchen", "1:06 AM", "Mono", "48 kHz", "24 MB"],
  ["First train", "4:09", "East platform", "5:15 AM", "Stereo", "96 kHz", "143 MB"],
  ["Open windows", "1:52"], ["Paper mill", "3:01"], ["Side streets", "2:26"],
  ["Empty pool", "5:10"], ["Bike spokes", "1:44"], ["Under the bridge", "3:25"],
  ["Southbound", "4:17"], ["Porch steps", "2:08"], ["Last light", "3:56"],
] as const;

const list = html`<ol class="xpui-scroll-area__list" role="list">${recordings.map(([title, time]) =>
  html`<li>${title}<span>${time}</span></li>`)}</ol>`;
const table = html`<table class="xpui-scroll-area__table">
  <thead><tr>${["Recording", "Length", "Location", "Start time", "Channels", "Sample rate", "File size"].map(label => html`<th scope="col">${label}</th>`)}</tr></thead>
  <tbody>${recordings.slice(0, 3).map(([title, ...cells]) =>
    html`<tr><th scope="row">${title}</th>${cells.map(cell => html`<td>${cell}</td>`)}</tr>`)}</tbody>
</table>`;

export const piece = definePiece({
  name: "scroll-area", title: "Scroll area", version: "1.0.0", linkVersion: 1,
  files: { css: "scroll-area.css", module: "scroll-area.ts" },
  params: [{
    kind: "bool", id: "wide", label: "Wide table", group: "Content",
    description: "Scroll across the recording details or down the list.",
    drives: { attr: "data-xpui-wide" }, default: false,
  }],
  presets: [
    { id: "list", title: "Tall list", values: {} },
    { id: "table", title: "Wide table", values: { wide: true } },
  ],
  markup: (root, { wide }) => wide ? scrollAreaTag(root, "Recording details", table) : scrollAreaTag(root, "Field recordings", list),
});
