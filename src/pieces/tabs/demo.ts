import type { Demo } from "../../core/demo.ts";
import type { mount } from "./tabs.ts";

type Tabs = ReturnType<typeof mount>;

export const demo: Demo<Tabs> = {
  answer: { none: "It opens what was asked for by itself, and needs no word back from the page." },
  /** The second, and back to the first: there and back. */
  async play(tabs, { wait }) {
    tabs.open(1);
    await wait(1600);
    tabs.open(0);
    await wait(700);
  },
  connect: `// in a <script type="module">, so that it runs after the tabs' own script
const tabs = XPUI.tabs.mount(document.querySelector(".xpui-tabs"));

tabs.root.addEventListener("xpui-tabs-change", ({ detail }) => {
  remember(detail.index); // your own work, so that the same one is open next time
});`,
  rest: (tabs) => tabs.open(0),
};
