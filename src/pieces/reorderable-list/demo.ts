import type { Demo } from "../../core/demo.ts";
import type { mount } from "./reorderable-list.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The rows are the answer: they stay in the order the visitor left them." },
  // the tall row goes to the top, the rows it passes part by its height, and then it goes back
  play: async (list, { wait }) => {
    list.move(2, 0);
    await wait(1200);
    list.move(0, 2);
    await wait(1200);
  },
  connect: `// in a <script type="module">, so that it runs after the list's own script
const list = XPUI.reorderableList.mount(document.querySelector(".xpui-reorderable-list"));

// in a form the list sends itself, in the order it shows. This is only for what else has to know
list.root.addEventListener("xpui-reorderable-list-change", ({ detail }) => {
  save(detail.order); // your own work
});`,
  rest: (list) => list.reset(),
};
