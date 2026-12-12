import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

/** The stylesheet does all of it. An iPhone only lets a link look pressed once something listens for touches on it. */
export const mount = createMount(defaults, ({ root, signal }) => {
  root.addEventListener("touchstart", () => {}, { signal, passive: true });
  return {};
});
