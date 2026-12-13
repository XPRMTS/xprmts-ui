import type { Demo } from "../../core/demo.ts";
import type { mount } from "./icon-set.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "They are drawings: nobody can press them, and they say nothing back." },
  play: { none: "Nothing plays: the icons stand still on the start page, and nothing loops." },
  connect: { none: "It needs no work of yours, and you can leave its script out." },
  rest() {},
};
