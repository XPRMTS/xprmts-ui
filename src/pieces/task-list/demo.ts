import type { Demo } from "../../core/demo.ts";
import type { mount } from "./task-list.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The check, the line and the count follow the same press." },
  play: { none: "A task stays where you left it until you check it off." },
  connect: `const list = document.querySelector(".xpui-task-list");

// A check, an uncheck and Undo each tell the page once.
list.addEventListener("xpui-task-list-change", ({ detail }) => {
  markTask(detail.value, detail.done); // your own work
});`,
  rest() {},
};
