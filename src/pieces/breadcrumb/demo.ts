import type { Demo } from "../../core/demo.ts";
import type { mount } from "./breadcrumb.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "A link leaves at once, so the page has nothing to say back." },
  play: { none: "It stands still until someone opens the steps in the middle." },
  connect: { none: "It needs no work of yours. These are plain links, and the browser follows them." },
  rest() {},
};
