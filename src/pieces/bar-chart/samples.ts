import type { BarChart } from "./markup.ts";

/** Made-up numbers for our own site and for the examples. */
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const shorten = (names: readonly string[]): string[] => names.map((name) => name.slice(0, 3));
const october = [154, 221, 168, 190, 268, 226, 187, 259, 244, 166, 203, 221, null, 138, 193, 136, 111, 186, 174, 130, 208, 251, 206, 242, 315, 262, 254, 338, 301, 246, 302];
const devices = [
  { name: "Phone", values: [120, 138, 96, 164, 188, 231, 152] },
  { name: "Laptop", values: [86, 97, 112, 104, 121, 68, 54] },
  { name: "Tablet", values: [34, 41, 28, 46, 52, 79, 63] },
];

export const samples = {
  week: { title: "Visits per day", of: "Day", names: days, short: shorten(days), series: [{ name: "Visits", values: [182, 214, 168, 246, 291, 347, 228] }] },
  month: { title: "Visits per day, October", of: "Day", names: october.map((_, i) => `October ${i + 1}`), short: october.map((_, i) => String(i + 1)), series: [{ name: "Visits", values: october }] },
  devices: { title: "Visits by device", of: "Day", names: days, short: shorten(days), series: devices },
  change: {
    title: "Change from the month before",
    of: "Month",
    names: months,
    short: shorten(months),
    series: [{ name: "Change", values: [12, 18, -7, -15, 4, 22, 31, 9, -11, -4, 16, 24] }],
    unit: "%",
    signed: true,
  },
} as const satisfies Record<string, BarChart>;

/** The same names and series without a single value: what a page has before its data comes. */
export const without = (chart: BarChart): BarChart => ({ ...chart, series: chart.series.map(({ name, values }) => ({ name, values: values.map(() => null) })) });
