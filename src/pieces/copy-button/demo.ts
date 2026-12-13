import type { Demo } from "../../core/demo.ts";
import type { mount } from "./copy-button.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "It copies by itself, and says how that went." },
  play: { none: "It would write into the clipboard of someone who asked for nothing." },
  connect: { none: "It needs no work of yours. What it copies stands in its markup." },
  rest() {},
};
