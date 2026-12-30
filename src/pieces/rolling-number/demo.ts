import type { Demo } from "../../core/demo.ts";
import type { mount } from "./rolling-number.ts";

type RollingNumber = ReturnType<typeof mount>;

/** Initial display state for restoring after playback. */
const before = new WeakMap<HTMLElement, string>();

export const demo: Demo<RollingNumber> = {
  answer: { none: "It only shows a number: nobody can press it." },
  /** A little more, then one digit longer, and back. */
  async play(number, { wait }) {
    before.set(number.root, number.value());
    for (const next of ["1,295", "1,307", "12,960"]) {
      number.set(next);
      await wait(1700);
    }
  },
  connect: `// in a <script type="module">, so that it runs after the number's own script
const number = XPUI.rollingNumber.mount(document.querySelector(".xpui-rolling-number"));

save("1,307"); // your own work
number.set("1,307"); // written as you want it read`,
  rest(number) {
    const was = before.get(number.root);
    before.delete(number.root);
    if (was !== undefined) number.set(was);
  },
};
