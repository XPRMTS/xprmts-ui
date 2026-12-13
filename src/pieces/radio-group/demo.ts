import type { Demo } from "../../core/demo.ts";
import type { mount } from "./radio-group.ts";

type Group = ReturnType<typeof mount>;

/** What was chosen before the scene began: a visitor's own choice is put back, not what the page opened with. */
const before = new WeakMap<HTMLElement, HTMLInputElement | undefined>();

const inputsOf = (root: HTMLElement): HTMLInputElement[] => Array.from(root.querySelectorAll<HTMLInputElement>('input[type="radio"]'));

export const demo: Demo<Group> = {
  answer: { none: "The rows answer by themselves: the one you choose takes the highlight and tells you more." },
  /** The choice goes to each of the others in turn, and then back to where it was. */
  async play({ root, refresh }, { wait }) {
    const inputs = inputsOf(root);
    const others = inputs.filter((input) => !input.checked && !input.matches(":disabled"));
    if (others.length === 0) return;
    before.set(root, inputs.find(({ checked }) => checked));
    for (const next of others) {
      next.checked = true;
      refresh();
      await wait(1300);
    }
  },
  connect: `// in a <script type="module">, so that it runs after the group's own script
const { root } = XPUI.radioGroup.mount(document.querySelector(".xpui-radio-group"));
const status = document.querySelector("#status"); // <p id="status" role="status"></p>

root.addEventListener("change", async () => {
  const { value } = root.querySelector("input:checked");
  status.textContent = "";
  try {
    await save(value); // your own work
    status.textContent = "Saved";
  } catch {
    status.textContent = "That did not work.";
  }
});`,
  rest({ root, refresh }) {
    if (!before.has(root)) return;
    const was = before.get(root);
    before.delete(root);
    if (was) was.checked = true;
    else for (const input of inputsOf(root)) input.checked = false;
    refresh();
  },
};
