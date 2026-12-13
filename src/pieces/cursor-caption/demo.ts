import type { Demo } from "../../core/demo.ts";
import type { mount } from "./cursor-caption.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "It names what a press will do and hears nothing back: there is nothing to answer." },
  play: { none: "It moves only with a real pointer, and a drawn one could pass for a stuck cursor." },
  connect: { none: "Mount it on the page or on a box, and name things with data-xpui-caption. It tells the page nothing." },
  rest() {},
};
