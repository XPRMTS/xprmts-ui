import type { Demo } from "../../core/demo.ts";
import type { mount } from "./sliding-cover.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "It opens and closes by itself, and the page has nothing to say back." },
  play: async (cover, { wait }) => {
    cover.open();
    await wait(1800);
    cover.close();
    await wait(900);
  },
  connect: `// in a <script type="module">, so that it runs after the cover's own script
const cover = XPUI.slidingCover.mount(document.querySelector(".xpui-sliding-cover"));

cover.root.addEventListener("xpui-sliding-cover-toggle", ({ detail }) => {
  remember(detail.open); // your own work: true while the cover is off
});`,
  rest: (cover) => cover.close(),
};
