import type { Demo } from "../../core/demo.ts";
import type { mount } from "./scroll-area.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The browser scrolls the contents directly." },
  play: { none: "Only the reader should move the page while reading." },
  connect: { none: "The script finds each area and lights the edges on its own." },
  rest() {},
};
