import type { Demo } from "../../core/demo.ts";
import type { mount } from "./text-link.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "A link leaves at once, so the page has nothing to say back." },
  async play(link, { wait }) {
    link.point(0.2);
    await wait(500);
    await wait(700, (share) => link.point(0.2 + 0.6 * share));
    await wait(300);
    link.press();
    await wait(500);
    link.release();
    await wait(600);
    link.point(false);
    await wait(600); // the drop has gone back into its line
  },
  connect: { none: "It is a plain link: the browser follows it, and the script only shows where someone points and that it is pressed." },
  rest: (link) => link.reset(),
};
