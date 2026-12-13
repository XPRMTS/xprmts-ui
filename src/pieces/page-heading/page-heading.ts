import { createMount } from "../../core/runtime/index.ts";
import { mountBreadcrumbs } from "../breadcrumb/inside.ts";
import { mountButtons } from "../button/inside.ts";

export const defaults = {};

/** Words and buttons. Only what stands in it needs a script. */
export const mount = createMount(defaults, ({ root, signal }) => {
  mountBreadcrumbs(root, signal);
  mountButtons(root, signal);
  return {};
});
