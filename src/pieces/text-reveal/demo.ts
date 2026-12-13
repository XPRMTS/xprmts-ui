import type { Demo } from "../../core/demo.ts";
import type { mount } from "./text-reveal.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The ink follows the lines on the page." },
  play: { none: "It runs once as the words come into view. Press Again to see it another time." },
  connect: { none: "The button and the first pass are already connected. Call play() to run it yourself." },
  rest: (copy) => copy.finish(),
};
