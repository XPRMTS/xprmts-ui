import type { Demo } from "../../core/demo.ts";
import type { mount } from "./table-of-contents.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "It answers a link by itself, with the browser's own jump." },
  play: { none: "It follows the page's own scroll, and the page is not ours to move." },
  connect: { none: "It needs no work of yours. Name the container with data-xpui-from, or write the list by hand." },
  rest() {},
};
