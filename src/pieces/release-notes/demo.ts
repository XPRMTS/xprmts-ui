import type { Demo } from "../../core/demo.ts";
import type { mount } from "./release-notes.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "A board opens and shuts by itself; the page has nothing to answer." },
  play: { none: "The boards stand still until someone opens one." },
  connect: { none: "It needs no work of yours: the releases are in the markup, and every board opens without a script too." },
  rest() {},
};
