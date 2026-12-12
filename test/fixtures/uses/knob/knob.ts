import { createMount } from "../../../../src/core/runtime/index.ts";

export const defaults = {};

export const mount = createMount(defaults, ({ root, signal }) => {
  root.addEventListener("click", () => root.setAttribute("data-xpui-presses", String(Number(root.getAttribute("data-xpui-presses")) + 1)), { signal });
  return {};
});
