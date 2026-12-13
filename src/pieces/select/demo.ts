import type { Demo } from "../../core/demo.ts";
import type { mount } from "./select.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "What was chosen stands there at once." },
  play: { none: "Its list opens over the page, and only someone who presses it asks for that." },
  connect: `// in a form it needs nothing: what was chosen is sent with it. This is for a page that answers at once
const select = document.querySelector(".xpui-select");

select.addEventListener("change", ({ target }) => {
  show(target.value); // your own work
});`,
  rest: (select) => select.setWrong(),
};
