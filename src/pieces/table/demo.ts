import type { Demo } from "../../core/demo.ts";
import type { mount } from "./table.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "It sorts and opens its rows by itself." },
  play: { none: "Rows that move by themselves take away what someone is reading." },
  connect: { none: "It needs no work of yours. It sorts and opens by itself." },
  rest() {},
};
