import type { Demo } from "../../core/demo.ts";
import type { mount } from "./article-grid.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "Each article opens through a link." },
  play: { none: "The cards respond when you point at them or focus their links." },
  connect: { none: "Each link already has the address of its article." },
  rest() {},
};
