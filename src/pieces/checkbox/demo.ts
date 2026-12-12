import type { Demo } from "../../core/demo.ts";
import type { mount } from "./checkbox.ts";

/** How the boxes stood before the scene began: what a visitor has ticked is put back, not what the page opened with. */
const before = new WeakMap<HTMLElement, ReadonlyMap<HTMLInputElement, boolean>>();

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The boxes answer by themselves: each is ticked at once, and the one for all follows." },
  /** Everything gets ticked, then everything emptied, and then it stands as it did. */
  async play({ root, refresh }, { wait }) {
    const boxes = Array.from(root.querySelectorAll<HTMLInputElement>("input[name]")).filter((box) => !box.disabled);
    before.set(root, new Map(boxes.map((box) => [box, box.checked])));
    for (const on of [true, false]) {
      for (const box of boxes) box.checked = on;
      refresh();
      await wait(1100);
    }
  },
  connect: `// in a <script type="module">, so that it runs after the boxes' own script
const { root } = XPUI.checkbox.mount(document.querySelector(".xpui-checkbox"));
const status = document.querySelector("#status"); // <p id="status" role="status"></p>

// once for each press, also on the box for all. By then every box is right
root.addEventListener("change", async () => {
  const ticked = [...root.querySelectorAll("input[name]:checked:enabled")].map(({ value }) => value);
  status.textContent = "";
  try {
    await save(ticked); // your own work
    status.textContent = "Saved";
  } catch {
    status.textContent = "That did not work.";
  }
});`,
  rest({ root, refresh }) {
    const boxes = before.get(root);
    if (!boxes) return;
    for (const [box, was] of boxes) box.checked = was;
    before.delete(root);
    refresh();
  },
};
