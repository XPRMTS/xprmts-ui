import type { Demo } from "../../core/demo.ts";
import type { mount } from "./expanding-picker.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The picker answers by itself, unless the page asks it to wait." },
  /** The next slice is pulled a little, then all the way, and goes back. */
  async play(picker, { wait }) {
    const { values, opened } = picker;
    const next = values[(values.indexOf(opened!) + 1) % values.length];
    picker.peek(next, 0.28);
    await wait(700);
    picker.peek(next);
    await wait(1500);
    picker.peek();
    await wait(700);
  },
  connect: `// in a <script type="module">, so that it runs after the picker's own script
const picker = XPUI.expandingPicker.mount(document.querySelector(".xpui-expanding-picker"));

picker.root.addEventListener("xpui-expanding-picker-choose", (event) => {
  const saved = save(event.detail.value); // your own work, and it gives back a promise
  event.detail.waitUntil(saved); // the button says "Yours" when it is kept, and "Try again" when it is not
});`,
  rest: (picker) => picker.peek(),
};
