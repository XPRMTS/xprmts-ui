import type { Demo } from "../../core/demo.ts";
import type { mount } from "./input-group.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The copy button copies by itself and says how that went. A word in front or behind needs nothing." },
  play: { none: "It would write into the clipboard of someone who asked for nothing." },
  connect: { none: "It needs no work of yours. What it copies is the text in the field, and the form sends the field as it is." },
  rest() {},
};
