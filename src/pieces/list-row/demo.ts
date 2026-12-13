import type { Demo } from "../../core/demo.ts";
import type { mount } from "./list-row.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "A link leaves at once, and a row marks itself as read or chosen." },
  play: { none: "The rows stand still until someone points at one." },
  connect: `const list = document.querySelector(".xpui-list-row");

list.addEventListener("xpui-list-row-read", ({ detail }) => {
  save(detail.row); // your own work
});`,
  rest() {},
};
