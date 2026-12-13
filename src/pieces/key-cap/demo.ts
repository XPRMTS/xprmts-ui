import type { Demo } from "../../core/demo.ts";
import type { mount } from "./key-cap.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "It only names a key: nobody can press it." },
  play: { none: "It stands still in its line of text." },
  connect: { none: "It needs no work of yours, and you can leave its script out." },
  rest() {},
};
