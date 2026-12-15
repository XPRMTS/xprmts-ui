import type { Demo } from "../../core/demo.ts";
import type { mount } from "./before-after.ts";

type BeforeAfter = ReturnType<typeof mount>;

export const demo: Demo<BeforeAfter> = {
  answer: {
    on: "xpui-before-after-change",
    endings: {
      Moved: async (copy, { wait }) => {
        copy.set(0.8);
        await wait(900);
      },
    },
    fails: { none: "Moving an edge cannot go wrong, so it has no ending for that." },
  },
  // the edge goes across the card once, to the far side, and comes back where it began
  play: async (copy, { wait }) => {
    copy.set(0.85);
    await wait(1300);
    copy.set(0.15);
    await wait(1500);
    copy.set(0.5);
    await wait(900);
  },
  connect: `// in a <script type="module">, so that it runs after the piece's own script
const compare = XPUI.beforeAfter.mount(document.querySelector(".xpui-before-after"));

compare.root.addEventListener("xpui-before-after-change", ({ detail }) => {
  note(detail.percent); // your own work: how many percent the first version has
});`,
  rest: (copy) => copy.reset(),
};
