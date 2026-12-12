import type { Demo } from "../../core/demo.ts";
import type { mount } from "./badge.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "A badge is a fact, not a control: nobody can press it." },
  async play(badge, { wait }) {
    badge.to(badge.state() === "ready" ? "review" : "ready");
    await wait(1600); // long enough to read the new word
    badge.reset();
    await wait(600); // back where it was before anyone else has it
  },
  connect: `import { mount } from "./xpui-badge.js";

const badge = mount(document.querySelector(".xpui-badge"));

badge.to("ready"); // in a list, badge.to("ready", 2) is the third one

// where the change matters, your page says it once for a screen reader
document.querySelector("[role=status]").textContent = "Ready";`,
  rest: (badge) => badge.reset(),
};
