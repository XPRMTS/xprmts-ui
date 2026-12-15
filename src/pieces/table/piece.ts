import { definePiece, html } from "../../core/index.ts";
import { tableInside } from "./markup.ts";

export const piece = definePiece({
  name: "table",
  title: "Table",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "table.css", module: "table.ts" },
  params: [
    {
      kind: "bool",
      id: "bars",
      label: "Bars",
      group: "Shape",
      description: "A thin bar under each number of the sorted column.",
      drives: { attr: "data-xpui-bars" },
      default: true,
    },
  ],
  presets: [{ id: "plain", title: "Only numbers", values: { bars: false } }],
  markup: (root) =>
    html`<div ${root}>${tableInside({
      label: "Rooms",
      columns: [{ head: "Room" }, { head: "Seats", numbers: true }, { head: "Size", numbers: true }, { head: "Floor", numbers: true }, { head: "Free from", numbers: true }],
      rows: [
        ["Studio", ["20", 20], ["64 m²", 64], "2", "11:00"],
        ["Library", ["12", 12], ["46 m²", 46], "1", "9:30"],
        ["Loft", ["10", 10], ["52 m²", 52], "4", "14:15"],
        ["Garden room", ["8", 8], ["28 m²", 28], "0", "10:00"],
        ["Office", ["4", 4], ["18 m²", 18], "1", "16:45"],
      ],
      sorted: { column: 1, down: true },
    })}</div>`,
});
