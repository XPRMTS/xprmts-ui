import type { Demo } from "../../core/demo.ts";
import type { mount } from "./type-styles.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "Words only stand there: nobody can press a style." },
  play: { none: "Type holds still, and so does every style here." },
  connect: { none: "It needs no work of yours: a style is a class, and you can leave its script out." },
  rest() {},
};
