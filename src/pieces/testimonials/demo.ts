import type { Demo } from "../../core/demo.ts";
import type { mount } from "./testimonials.ts";

type Testimonials = ReturnType<typeof mount>;

export const demo: Demo<Testimonials> = {
  answer: { none: "Choosing a voice asks nothing of the page." },
  play: { none: "The voice changes only when someone chooses another, never by itself." },
  connect: `// it needs nothing to work. This is for a page that wants to know which voice was read
const voices = document.querySelector(".xpui-testimonials");

voices.addEventListener("xpui-testimonials-shown", ({ detail }) => {
  countRead(detail.index); // your own work
});`,
  rest() {},
};
