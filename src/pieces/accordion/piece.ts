import { definePiece } from "../../core/index.ts";
import { accordionMarkup } from "./markup.ts";

export const piece = definePiece({
  name: "accordion", title: "Accordion", version: "1.0.0", linkVersion: 1,
  files: { css: "accordion.css", module: "accordion.ts" },
  params: [{
    kind: "bool", id: "single", label: "One at a time", group: "Behavior",
    description: "Opening a question closes the last one.",
    drives: { attr: "data-xpui-single" }, default: false,
  }],
  presets: [{ id: "single", title: "One at a time", values: { single: true } }],
  markup: (root, { single }) => accordionMarkup(root, [
    ["What should I bring?", "A sketchbook and a pen. We have ink and paper here."],
    ["Can I bring a friend?", "Yes. Save a spot for each of you at the press."],
    ["When can I take my print home?", "Give the ink a day to dry. Pick it up any time after noon the next day."],
  ], single ? "xpui-print-day" : undefined),
});
