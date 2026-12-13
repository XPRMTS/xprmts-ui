import type { Demo } from "../../core/demo.ts";
import type { mount } from "./section-title.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "A heading answers nothing: the number is a plain link to its own address." },
  play: { none: "It moves once, the first time it comes into view, and never again, so there is nothing to play." },
  connect: { none: "It needs no work of yours: give each one a unique id, and the page's own number." },
  rest() {},
};
