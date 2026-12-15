import type { Demo } from "../../core/demo.ts";
import type { mount } from "./bar-chart.ts";

type Chart = ReturnType<typeof mount>;

const rowsOf = ({ root }: Chart): number => root.querySelector("table")?.tBodies[0]?.rows.length ?? 0;

export const demo: Demo<Chart> = {
  answer: { none: "It is read, and the number on the bar is the answer." },
  /** A few values one after the other, as a hand goes along the row. */
  async play(copy, { wait }) {
    const rows = rowsOf(copy);
    const stops = [...new Set([0.1, 0.3, 0.5, 0.75, 0.95].map((share) => Math.floor(share * rows)))];
    for (const stop of stops) {
      copy.read(stop);
      await wait(700);
    }
  },
  connect: `// in a <script type="module">, so that it runs after the chart's own script
const chart = XPUI.barChart.mount(document.querySelector(".xpui-bar-chart"));

// the value that is read. When none is any more, name and series are empty
chart.root.addEventListener("xpui-bar-chart-read", ({ detail }) => {
  follow(detail.name, detail.value); // your own work
});`,
  rest(copy) {
    copy.read(null);
  },
};
