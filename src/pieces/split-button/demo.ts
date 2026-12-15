import type { Demo } from "../../core/demo.ts";
import { events, type mount } from "./split-button.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: {
    on: events.act,
    endings: {
      async Saved(split, { wait }) {
        split.setWorking(true);
        await wait(900);
        split.done();
      },
      async "Did not work"(split, { wait }) {
        split.setWorking(true);
        await wait(900);
        split.fail();
      },
    },
    fails: "Did not work",
  },
  play: { none: "Its menu would open over what somebody is reading." },
  connect: `// in a <script type="module">, so that it runs after the button's own script
const split = XPUI.splitButton.mount(document.querySelector(".xpui-split-button"));

split.root.addEventListener("xpui-split-button-act", async ({ detail }) => {
  split.setWorking(true);
  try {
    await save(detail.value); // your own work: "save", "copy", "draft" or "close"
    split.done();
  } catch {
    split.fail(); // it says "Try again"
  }
});`,
  rest: (split) => split.reset(),
};
