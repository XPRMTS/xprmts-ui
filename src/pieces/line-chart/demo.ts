import type { Demo } from "../../core/demo.ts";
import type { mount } from "./line-chart.ts";

type Chart = ReturnType<typeof mount>;

const rowsOf = ({ root }: Chart): number => root.querySelector("table")?.tBodies[0]?.rows.length ?? 0;

export const demo: Demo<Chart> = {
  answer: { none: "It is read, and the light up to the value is the answer." },
  /** A few values one after the other, as a hand goes along the line. */
  async play(copy, { wait }) {
    const rows = rowsOf(copy);
    const stops = [...new Set([0.1, 0.35, 0.6, 0.9].map((share) => Math.floor(share * rows)))];
    for (const stop of stops) {
      copy.read(stop);
      await wait(900);
    }
  },
  connect: `// in a <script type="module">, so that it runs after the chart's own script
const chart = XPUI.lineChart.mount(document.querySelector(".xpui-line-chart"));

// the value that is read, with every line's number. When none is any more, name is empty
chart.root.addEventListener("xpui-line-chart-read", ({ detail }) => {
  follow(detail.name, detail.values); // your own work
});`,
  rest(copy) {
    copy.read(null);
  },
};
