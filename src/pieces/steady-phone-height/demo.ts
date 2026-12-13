import type { Demo } from "../../core/demo.ts";
import type { mount } from "./steady-phone-height.ts";

type Steady = ReturnType<typeof mount>;

export const demo: Demo<Steady> = {
  answer: { none: "A section takes no pointer and no key, and says nothing back." },
  play: { none: "It is a height, and nothing in it moves. On the start page card a real pointer swaps the bars; nothing else is played." },
  connect: {
    none: "It needs no work of yours. Code that measured a section can listen for xpui-steady-height on the window, which comes when a turned phone gives it a new height.",
  },
  rest() {},
};
