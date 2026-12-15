import type { Demo } from "../../core/demo.ts";
import type { mount } from "./loading-placeholder.ts";

type LoadingPlaceholder = ReturnType<typeof mount>;

/** What arrives, in the order of the shapes. */
const VALUES = ["2.4 MB", "Today, 14:20", "4 people"];

export const demo: Demo<LoadingPlaceholder> = {
  answer: { none: "It only keeps the place. What the page then shows is its own, and goes in with put." },
  play: async (copy, { wait }) => {
    await wait(900); // the shapes breathe for a moment, as if the values were on their way
    for (const [i, value] of VALUES.entries()) {
      copy.put(i, value);
      await wait(160);
    }
    await wait(1800);
  },
  connect: `// in a <script type="module">, so that it runs after the piece's own script
const card = XPUI.loadingPlaceholder.mount(document.querySelector(".xpui-loading-placeholder"));

load() // your own work: the values, in the order of the shapes
  .then((facts) => {
    if (facts) card.fill(facts); // each comes in at the place of its shape, and nothing around it moves
  });`,
  rest: (copy) => copy.wipe(),
};
