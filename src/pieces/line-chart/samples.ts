import type { LineChart } from "./markup.ts";

/** Made-up numbers for our own site and for the examples. */
const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const short = months.map((name) => name.slice(0, 3));
const harbour = [4, 5, 8, 11, 15, 18, 21, 21, 18, 13, 8, 5];
const hillside = [1, 2, 6, 9, 13, 17, 19, 19, 15, 10, 5, 2];
const plains = [-3, -1, 4, 10, 15, 19, 23, 22, 16, 9, 3, -2];
const coast = [8, 9, 11, 14, 17, 20, 23, 23, 21, 17, 12, 9];
const sleep = [7.5, 6.5, 7, 8, 8.5, 7, 6, 5.5, 7, 7.5, 8, 8.5, 9, 7.5, 6.5, 6, 7, 7.5, 8, 7, 6.5, 5.5, 6, 7.5, 8, 8.5, 7.5, 7, 6.5, 7.5, 8];

const temperature = { of: "Month", names: months, short, unit: "°" } as const;

export const samples = {
  one: { ...temperature, title: "Temperature by month", series: [{ name: "Harbor", values: harbour }] },
  two: { ...temperature, title: "Temperature by month, two places", series: [{ name: "Harbor", values: harbour }, { name: "Hillside", values: hillside }] },
  four: {
    ...temperature,
    title: "Temperature by month, four places",
    series: [{ name: "Harbor", values: harbour }, { name: "Hillside", values: hillside }, { name: "Plains", values: plains }, { name: "Coast", values: coast }],
  },
  gap: {
    ...temperature,
    title: "Temperature by month, August missing for Coast",
    series: [{ name: "Harbor", values: harbour }, { name: "Coast", values: coast.map((value, i) => (i === 7 ? null : value)) }],
  },
  sleep: {
    title: "Hours slept, October",
    of: "Day",
    names: sleep.map((_, i) => `October ${i + 1}`),
    short: sleep.map((_, i) => String(i + 1)),
    series: [{ name: "Sleep", values: sleep }],
    unit: " h",
    filled: true,
  },
} as const satisfies Record<string, LineChart>;

/** The same names and series without a single value: what a page has before its data comes. */
export const without = (chart: LineChart): LineChart => ({ ...chart, series: chart.series.map(({ name, values }) => ({ name, values: values.map(() => null) })) });
