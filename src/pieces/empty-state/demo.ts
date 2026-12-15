import type { Demo } from "../../core/demo.ts";
import type { mount } from "./empty-state.ts";

type EmptyState = ReturnType<typeof mount>;

export const demo: Demo<EmptyState> = {
  answer: { none: "The press adds the row for real, and the list stands where the empty state was." },
  /** The room opens in the middle and the new row stands there, as if the button were pointed at. Then it closes. */
  async play(copy, { wait }) {
    await wait(300);
    copy.hint(true);
    await wait(1700);
    copy.hint(false);
    await wait(900);
  },
  connect: `// in a <script type="module">, so that it runs after the empty state's own script
const empty = XPUI.emptyState.mount(document.querySelector(".xpui-empty-state"));

empty.root.addEventListener("xpui-empty-state-add", () => {
  create(); // your own work
});`,
  rest(copy) {
    copy.hint(false);
    copy.reset();
  },
};
