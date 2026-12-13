import { definePiece } from "../../core/index.ts";
import { dateTag, type DateWords } from "./markup.ts";

const ONE: DateWords = { label: "Date", name: "date", max: "2027-06-30", off: "2026-12-24 2026-12-25" };
const STAY: DateWords = { ...ONE, range: true, label: "Arrival", endLabel: "Departure", name: "arrival", endName: "departure", value: "2026-12-18", endValue: "2026-12-22", missing: "Choose the days" };

export const piece = definePiece({
  name: "date-picker",
  title: "Date picker",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "date-picker.css", module: "date-picker.ts" },
  uses: ["button", "form-field", "rolling-number"],
  params: [
    {
      kind: "number",
      id: "width",
      label: "Width",
      group: "Shape",
      description: "Of the calendar. In a narrow window it is as wide as there is room.",
      drives: { css: "--xpui-date-picker-width" },
      default: 308,
      min: 252,
      max: 420,
      step: 4,
      unit: "px",
    },
    {
      kind: "bool",
      id: "range",
      label: "A stay",
      group: "Content",
      description: "Two days instead of one. The days between them have an even tint, and the nights are counted.",
      drives: { attr: "data-xpui-range" },
      default: false,
    },
    {
      kind: "bool",
      id: "stands",
      label: "Stands open",
      group: "Shape",
      description: "The calendar is open from the start, in a place of its own on the page, and stays open: the button takes the focus into it, and Escape leaves it as it is.",
      drives: { attr: "data-xpui-stands" },
      default: false,
    },
  ],
  presets: [
    { id: "stay", title: "A stay", values: { range: true } },
    { id: "open", title: "Standing open", values: { range: true, stands: true } },
  ],
  markup: (root, { range, stands }) => dateTag(root, { ...(range ? STAY : ONE), stands }),
});
