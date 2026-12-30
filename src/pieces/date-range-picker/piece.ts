import { definePiece } from "../../core/index.ts";
import { rangeTag, type RangeWords } from "./markup.ts";

const STAY: RangeWords = { label: "Arrival", endLabel: "Departure", name: "arrival", endName: "departure", value: "2026-12-08", endValue: "2026-12-11", max: "2027-11-30", off: "2026-12-25 2026-12-26" };
const HIRE: RangeWords = { ...STAY, label: "First day", endLabel: "Last day", name: "first-day", endName: "last-day" };

export const piece = definePiece({
  name: "date-range-picker",
  title: "Date range picker",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "date-range-picker.css", module: "date-range-picker.ts" },
  uses: ["button", "form-field"],
  params: [
    {
      kind: "enum",
      id: "counts",
      label: "Counts",
      group: "Content",
      description: "The 17th through the 24th is seven nights or eight days, counting both dates.",
      drives: { option: "counts" },
      default: "nights",
      options: [
        { value: "nights", label: "Nights" },
        { value: "days", label: "Days" },
      ],
    },
    {
      kind: "bool",
      id: "filled",
      label: "Days chosen",
      group: "Content",
      description: "Start with a selected date range. Disable for an empty selection.",
      drives: { attr: "data-xpui-filled" },
      default: true,
    },
    {
      kind: "number",
      id: "row",
      label: "Week height",
      group: "Shape",
      description: "Reserve six rows for each month to keep the calendar height fixed.",
      drives: { css: "--xpui-date-range-picker-row" },
      default: 36,
      min: 32,
      max: 52,
      step: 4,
      unit: "px",
    },
  ],
  presets: [
    { id: "days", title: "Counts days", values: { counts: "days" } },
    { id: "empty", title: "Nothing chosen", values: { filled: false } },
  ],
  markup: (root, { counts, filled }) => rangeTag(root, { ...(counts === "days" ? HIRE : STAY), ...(!filled && { value: "", endValue: "" }) }),
});
