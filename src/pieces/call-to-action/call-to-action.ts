import { createMount } from "../../core/runtime/index.ts";
import { mountButtons } from "../button/inside.ts";

export const defaults = {};

/** The light is the stylesheet's alone, so the band is the same without a script. Only its button needs one. */
export const mount = createMount(defaults, ({ root, signal }) => {
  mountButtons(root, signal);
  return {};
});
