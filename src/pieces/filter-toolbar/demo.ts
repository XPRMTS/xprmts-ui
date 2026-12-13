import type { Demo } from "../../core/demo.ts";
import type { mount } from "./filter-toolbar.ts";

type FilterToolbar = ReturnType<typeof mount>;

const QUIET = { say: false };

export const demo: Demo<FilterToolbar> = {
  answer: { none: "The list is the example's own and filters by itself: what to do with the change is the page's." },
  /** Three filters come on, one after another, and one press takes them all away. */
  async play(bar, { wait }) {
    for (const [name, value] of [["status", "Review"], ["type", "Collage"], ["date", "This week"]] as const) {
      bar.set(name, value, QUIET);
      await wait(1300);
    }
    bar.clear(QUIET);
    await wait(1300);
  },
  connect: `// in a <script type="module">, so that it runs after the toolbar's own script
const bar = XPUI.filterToolbar.mount(document.querySelector(".xpui-filter-toolbar"));

// the list in the toolbar filters itself. Whatever else follows a change hears it too, with the filters that are on:
bar.root.addEventListener("xpui-filter-toolbar-change", async ({ detail }) => {
  await loadResults(detail.filters); // your own work
});`,
  rest: (bar) => bar.clear(QUIET),
};
