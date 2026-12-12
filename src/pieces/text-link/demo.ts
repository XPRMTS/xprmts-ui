import type { Demo } from "../../core/demo.ts";
import type { mount } from "./text-link.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "A link leaves at once, so the page has nothing to say back." },
  async play(link, { wait }) {
    // the line of one that stands alone does not part under a pointer, and there would be nothing to see
    if (link.root.getAttribute("data-xpui-place") !== "alone") await wait(900, (share) => link.point(0.2 + 0.4 * share));
    link.press();
    await wait(600);
    link.point();
    link.release();
    await wait(500); // it has run off
  },
  connect: { none: "It is a plain link: the browser follows it, and the script only moves the line." },
  rest: (link) => link.reset(),
};
