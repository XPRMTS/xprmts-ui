import type { Demo } from "../../core/demo.ts";
import type { mount } from "./call-to-action.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The band only stands there. Its button is our own, and answers for itself." },
  play: { none: "Its light follows the page's scroll, and a pointer or the keyboard on it lights it too, so it never plays by itself." },
  connect: { none: "The button in it is our own button, and is connected like one that stands alone." },
  rest() {},
};
