import { createMount } from "../../core/runtime/index.ts";
import { mountButtons } from "../button/inside.ts";

export const defaults = {};

/** A list of links, and the browser's own. The script only folds the middle where it is narrow, and opens it again. */
export const mount = createMount(defaults, ({ root, signal }) => {
  const more = root.querySelector<HTMLElement>(".xpui-breadcrumb__more .xpui-button");
  mountButtons(root, signal);

  function open(): void {
    root.setAttribute("data-xpui-folds", "open");
    root.querySelector<HTMLElement>(".xpui-breadcrumb__step--between a")?.focus(); // the button is gone, and the focus goes on where it led
  }
  if (more) root.setAttribute("data-xpui-folds", "true");
  more?.addEventListener("click", open, { signal });
  signal.addEventListener("abort", () => root.removeAttribute("data-xpui-folds"));
  return { open };
});
