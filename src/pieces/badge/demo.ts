import type { Demo, DemoFor } from "../../core/demo.ts";
import type { mount } from "./badge.ts";

type Badge = ReturnType<typeof mount>;

export const demo: Demo<Badge> = {
  answer: { none: "A badge is a fact, not a control: nobody can press it." },
  /** Something comes up, and is dealt with. Each word stays long enough to be read. One that cannot change stays as it is. */
  async play(badge, { wait }) {
    const words = badge.root.querySelector(".xpui-badge__one")?.querySelectorAll(".xpui-badge__word").length ?? 0;
    if (words < 2) return;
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

badge.to("done"); // one of the states in its markup. In a list, badge.to("done", 2) is the third one
status.textContent = "Live"; // for a screen reader, where the change matters`,
  rest: (badge) => badge.reset(),
};

/** In place of `demo` for a badge that is copied with "Can change" switched off: it has no other state to go to. */
export const still: Demo<Badge> = {
  ...demo,
  play: { none: "It says one thing and stays that way." },
  connect: { none: "It needs no work of yours. Nothing about it changes, so you can leave its script out." },
};

export const demoFor: DemoFor<Badge> = ({ changes }) => (changes === false ? still : demo);
