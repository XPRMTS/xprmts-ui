import type { Demo } from "../../core/demo.ts";
import type { mount } from "./following-highlight.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The links are the page's own: the light only follows where the pointer or the key is." },
  /** The light visits the row, then the list, one link at a time, and goes out. */
  async play(light, { wait }) {
    for (const group of [0, 1]) {
      for (const link of [0, 2, 1, 3]) {
        light.show(link, group);
        await wait(750);
      }
      light.show(undefined, group);
      await wait(600);
    }
  },
  connect: { none: "There is nothing to connect: it finds the links by itself. A link added later is followed too." },
  rest(light) {
    light.show(undefined, 0);
    light.show(undefined, 1);
  },
};
