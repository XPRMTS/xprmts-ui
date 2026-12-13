import type { Demo } from "../../core/demo.ts";
import type { mount } from "./picture-frame.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "A picture is looked at, not used." },
  play: { none: "It moves only while its picture is loading." },
  connect: { none: "It needs no work of yours. The address of the picture stands in its markup." },
  rest() {},
};
