import type { Demo } from "../../core/demo.ts";
import type { mount } from "./speed-guard.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "It is a readout: nobody can press it, and it asks nothing of the page." },
  play: { none: "It shows what this browser runs and moves only when that changes, which a demo cannot make happen." },
  connect: { none: "Put the list on the page and its script marks the level. Pieces that move ask the guard on their own." },
  rest() {},
};
