import type { Demo } from "../../core/demo.ts";
import type { mount } from "./page-not-found.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The example puts the word right and stays here." },
  play: { none: "The loose letters swing a little when the page opens, and when you touch them." },
  connect: { none: "Give pageNotFoundInside the address and the paths that exist. Its link works on its own." },
  rest() {},
};
