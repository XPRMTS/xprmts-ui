import type { Demo } from "../../core/demo.ts";
import type { mount } from "./carousel.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The row needs nothing from the page." },
  play: { none: "It is moved by hand, and never by itself." },
  connect: `const row = XPUI.carousel.mount(document.querySelector(".xpui-carousel"));
row.root.addEventListener("xpui-carousel-change", (event) => {
  showDetails(event.detail.index); // your own work. 0 is the first
});`,
  rest: (row) => row.go(0, "at once"),
};
