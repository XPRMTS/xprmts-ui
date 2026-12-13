import { createOpener } from "../../behaviours/opener.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

export const defaults = {};

export const mount = createMount(defaults, ({ root, motion, signal }) => {
  for (const row of root.querySelectorAll<HTMLElement>(".xpui-accordion__row")) {
    if (row.closest(".xpui-accordion") !== root) continue;
    const opener = row.querySelector("summary")!;
    const panel = row.querySelector<HTMLElement>(".xpui-accordion__panel")!;
    const fold = createOpener({ root: row, opener, panel, motion, signal }, {
      floating: { side: "below", align: "start" },
      coming: springs.turn, going: springs.turn,
      ended() { panel.removeAttribute("inert"); }, // native details can be found by page search again
      told(_, reason) {
        if (reason === "escape") row.removeAttribute("open");
      },
    });

    // The browser also closes a named sibling. Follow both changes before paint.
    const sync = () => row.hasAttribute("open") ? fold.unfold() : fold.close("toggle");
    sync();
    const changes = new MutationObserver(sync);
    changes.observe(row, { attributeFilter: ["open"] });
    signal.addEventListener("abort", () => changes.disconnect());

    let space = false;
    opener.addEventListener("keydown", (event) => {
      if (event.target !== opener || event.defaultPrevented) return;
      if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
      else if (event.key === " ") space = true;
    }, { signal });
    opener.addEventListener("blur", () => { space = false; }, { signal });
    opener.addEventListener("keyup", (event) => {
      if (event.key !== " " || event.target !== opener) return;
      if (!space) event.preventDefault();
      space = false;
    }, { signal });
  }
  return {};
});
