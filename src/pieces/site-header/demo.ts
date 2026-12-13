import type { Demo } from "../../core/demo.ts";
import type { mount } from "./site-header.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "Its links leave at once, and what its button does is seen on the page." },
  play: { none: "Its menu opens over the page, and only someone who presses the button asks for that." },
  connect: `const header = document.querySelector(".xpui-site-header");

// the button is there twice, in the row and in the phone menu: this hears both
header.addEventListener("click", ({ target }) => {
  if (!target.closest('[data-xpui-does="main"]')) return;
  write(); // your own work
});`,
  rest: (header) => header.close(),
};
