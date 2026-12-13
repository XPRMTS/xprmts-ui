import type { Demo } from "../../core/demo.ts";
import type { mount } from "./page-heading.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The words only stand there, and each button answers for itself." },
  play: { none: "A heading has nothing to play." },
  connect: { none: "Each button in it is our own button, and is connected like one that stands alone." },
  rest() {},
};
