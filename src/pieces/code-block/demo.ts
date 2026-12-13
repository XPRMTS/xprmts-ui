import type { Demo } from "../../core/demo.ts";
import type { mount } from "./code-block.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The copy button tells you whether it worked." },
  play: { none: "Copying would replace whatever you have on your clipboard." },
  connect: { none: "The button reads the code directly from the page." },
  rest() {},
};
