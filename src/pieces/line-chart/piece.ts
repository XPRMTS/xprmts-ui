import { definePiece } from "../../core/index.ts";
import { lineChartTag, type LineChart } from "./markup.ts";
import { samples, without } from "./samples.ts";

const shown = (shows: "one" | "two" | "four" | "gap" | "sleep"): LineChart => samples[shows];

export const piece = definePiece({
  name: "line-chart",
  title: "Line chart",
  version: "1.0.0",
  linkVersion: 1,
  files: { css: "line-chart.css", module: "line-chart.ts" },
  params: [
    {
      kind: "enum",
      id: "shows",
      label: "Shows",
      group: "Data",
      description: "One line, two, four, two with a value missing, and a filled line over a month.",
      drives: { attr: "data-xpui-shows" },
      default: "one",
      options: [
        { value: "one", label: "One place" },
        { value: "two", label: "Two places" },
        { value: "four", label: "Four places" },
        { value: "gap", label: "One value missing" },
        { value: "sleep", label: "Filled, 31 days" },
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
      drives: { css: "--xpui-line-chart-height" },
      default: 260,
      min: 180,
      max: 400,
      step: 4,
      unit: "px",
    },
  ],
  presets: [
    { id: "one", title: "One place", values: {} },
    { id: "two", title: "Two places", values: { shows: "two" } },
    { id: "four", title: "Four places", values: { shows: "four" } },
    { id: "gap", title: "One value missing", values: { shows: "gap" } },
    { id: "sleep", title: "Filled, 31 days", values: { shows: "sleep" } },
    { id: "loading", title: "Loading", values: { state: "loading" } },
    { id: "empty", title: "No data yet", values: { state: "empty" } },
  ],
  markup: (root, { shows, state }) => lineChartTag(root, state === "ready" ? shown(shows) : without(shown(shows))),
});
