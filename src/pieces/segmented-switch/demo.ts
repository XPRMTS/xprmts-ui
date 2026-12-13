import type { Demo } from "../../core/demo.ts";
import type { mount } from "./segmented-switch.ts";

type SegmentedSwitch = ReturnType<typeof mount>;

export const demo: Demo<SegmentedSwitch> = {
  answer: { none: "It shows the new choice by itself, and needs no word back from the page." },
  /** The second, and back to the first. */
  async play(copy, { wait }) {
    copy.select(1);
    await wait(1400);
    copy.select(0);
    await wait(600);
  },
  connect: `// in a <script type="module">, so that it runs after the switch's own script
const view = XPUI.segmentedSwitch.mount(document.querySelector(".xpui-segmented-switch"));

view.root.addEventListener("change", () => {
  show(view.value); // your own work
});`,
  rest: (copy) => copy.select(0),
};
