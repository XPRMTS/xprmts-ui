import type { Demo } from "../../core/demo.ts";
import type { mount } from "./show-hide.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The rows open and close by themselves." },
  play: { none: "Text that opens by itself pushes away what someone is reading." },
  connect: { none: "It needs no work of yours. The browser opens and closes the rows." },
  rest() {},
};
