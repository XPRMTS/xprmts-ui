import type { Demo } from "../../core/demo.ts";
import type { mount } from "./toggle-group.ts";

type ToggleGroup = ReturnType<typeof mount>;

const before = new WeakMap<HTMLElement, string[]>();

export const demo: Demo<ToggleGroup> = {
  answer: { none: "What is on shows at once, and a form sends it." },
  /** The gaps close one after the other, and open again. */
  async play(group, { wait }) {
    const was = group.values();
    before.set(group.root, was);
    const all = [...group.root.querySelectorAll<HTMLInputElement>(".xpui-toggle-group__input")].map(({ value }) => value);
    const now = new Set(was);
    for (const value of all.filter((one) => !now.has(one))) {
      now.add(value);
      group.set([...now]);
      await wait(700);
    }
    group.set(was);
    await wait(600);
  },
  connect: `// in a form it needs nothing: each one that is on is sent with it. This is for a page that answers at once
const group = document.querySelector(".xpui-toggle-group");

group.addEventListener("change", ({ target }) => {
  show(target.value, target.checked); // your own work
});`,
  rest(group) {
    const was = before.get(group.root);
    before.delete(group.root);
    if (was) group.set(was);
  },
};
