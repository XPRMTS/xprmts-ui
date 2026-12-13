import type { Demo } from "../../core/demo.ts";
import type { mount } from "./divider.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "A line says nothing back: nobody can press it." },
  play: { none: "A line stands still, and so does its word." },
  connect: { none: "It needs no work of yours, and you can leave its script out." },
  rest() {},
};
