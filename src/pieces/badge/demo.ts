import type { Demo } from "../../core/demo.ts";
import type { mount } from "./badge.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "A badge is a fact, not a control: nobody can press it." },
  /** Something comes up, and is dealt with. Each word stays long enough to be read. */
  async play(badge, { wait }) {
    for (const state of ["attention", "done"]) {
      if (badge.state() === state) continue;
      badge.to(state);
      await wait(1600);
    }
    badge.reset();
    await wait(600); // back where it was before anyone else has it
  },
  connect: `// in a <script type="module">, so that it runs after the badge's own script
const badge = XPUI.badge.mount(document.querySelector(".xpui-badge"));
const status = document.querySelector("#status"); // <p id="status" role="status"></p>

badge.to("done"); // in a list, badge.to("done", 2) is the third one
status.textContent = "Live"; // for a screen reader, where the change matters`,
  rest: (badge) => badge.reset(),
};
