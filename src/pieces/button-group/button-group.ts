import { createMount } from "../../core/runtime/index.ts";
import { mountButtons } from "../button/inside.ts";

export const defaults = {};

/** The choosing is the browser's own. Only the buttons inside need a script, for their light and their press. */
export const mount = createMount(defaults, ({ root, signal }) => {
  mountButtons(root, signal);
  return {};
});
