import type { Demo } from "../../core/demo.ts";
import type { mount } from "./count-badge.ts";

type CountBadge = ReturnType<typeof mount>;

const QUIET = { say: false };

export const demo: Demo<CountBadge> = {
  answer: { none: "The count is the page's to change: the buttons beside it are the example's own." },
  /** Mail comes in, one by one, and is read. Each number stays long enough to see it land. */
  async play(badge, { wait }) {
    for (const by of [1, 1, 1]) {
      badge.add(by, QUIET);
      await wait(1300);
    }
    badge.clear(QUIET);
    await wait(1300);
  },
  connect: `// in a <script type="module">, so that it runs after the badge's own script
const badge = XPUI.countBadge.mount(document.querySelector(".xpui-count-badge"));

// the number is the page's: badge.set(5), or badge.add() for the next one. It lands once, 0 hides it,
// and a screen reader hears "5 unread" once. Whatever else must follow a change hears it as well:
badge.root.addEventListener("xpui-count-badge-change", async ({ detail }) => {
  if (detail.count === 0) await markAllRead(); // your own work
});`,
  rest: (badge) => badge.reset(),
};
