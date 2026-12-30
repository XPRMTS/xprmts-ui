import { definePiece } from "../../core/index.ts";
import { barChartTag, type BarChart } from "./markup.ts";
import { samples, without } from "./samples.ts";

const shown = (shows: "week" | "month" | "devices" | "stacked" | "change"): BarChart => (shows === "stacked" ? { ...samples.devices, title: "Visits by device, together", stacked: true } : samples[shows]);

export const piece = definePiece({
  name: "bar-chart",
  title: "Bar chart",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "bar-chart.css", module: "bar-chart.ts" },
  params: [
    {
      kind: "enum",
      id: "shows",
      label: "Shows",
      group: "Data",
      description: "Few wide bars, many narrow ones, three series side by side or stacked, and values below zero.",
      drives: { attr: "data-xpui-shows" },
      default: "week",
      options: [
        { value: "week", label: "A week" },
        { value: "month", label: "A month" },
        { value: "devices", label: "Three series" },
        { value: "stacked", label: "Stacked" },
        { value: "change", label: "Below zero" },
      ],
    },
    {
      kind: "enum",
      id: "state",
      label: "State",
      group: "Data",
      description: "Keep the scale and labels visible while loading or empty.",
      drives: { attr: "data-xpui-state" },
      default: "ready",
      options: [
        { value: "ready", label: "Ready" },
        { value: "loading", label: "Loading" },
        { value: "empty", label: "No data yet" },
      ],
    },
    {
      kind: "number",
      id: "height",
      label: "Height",
      group: "Shape",
      description: "Chart height includes the labels below the plot and excludes the title.",
      drives: { css: "--xpui-bar-chart-height" },
      default: 240,
      min: 180,
      max: 400,
      step: 4,
      unit: "px",
    },
  ],
  presets: [
    { id: "week", title: "A week", values: {} },
    { id: "month", title: "A month", values: { shows: "month" } },
    { id: "devices", title: "Three series", values: { shows: "devices" } },
    { id: "stacked", title: "Stacked", values: { shows: "stacked" } },
    { id: "change", title: "Below zero", values: { shows: "change" } },
    { id: "loading", title: "Loading", values: { state: "loading" } },
    { id: "empty", title: "No data yet", values: { state: "empty" } },
  ],
  markup: (root, { shows, state }) => barChartTag(root, state === "ready" ? shown(shows) : without(shown(shows))),
});
