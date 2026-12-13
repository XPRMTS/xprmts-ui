import type { Demo } from "../../core/demo.ts";
import type { mount } from "./back-to-top.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "It answers a press by itself, and the page runs back to the start." },
  play: { none: "It would have to scroll the page of someone who asked for nothing." },
  connect: { none: "It needs no work of yours. Put an id on the top of your page, and say where a scroller is in data-xpui-scroller." },
  rest() {},
};
