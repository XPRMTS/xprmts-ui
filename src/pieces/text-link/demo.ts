import type { Demo } from "../../core/demo.ts";
import type { mount } from "./text-link.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "A link leaves at once, so the page has nothing to say back." },
  async play(link, { wait }) {
    link.point();
    await wait(700);
    link.press();
    await wait(500);
    link.release();
    await wait(500);
    link.point(false);
    await wait(300); // its line is thin again
  },
  connect: { none: "It is a plain link: the browser follows it, and the script only shows the press." },
  rest: (link) => link.reset(),
};
