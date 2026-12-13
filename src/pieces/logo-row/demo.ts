import type { Demo } from "../../core/demo.ts";
import type { mount } from "./logo-row.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "Nothing is sent: a mark is only pointed at." },
  play: { none: "It moves only under a hand, a finger or the keyboard." },
  connect: { none: "It needs no work of yours. Names, links and colors stand in its markup." },
  rest(row) {
    row.point(undefined);
  },
};
