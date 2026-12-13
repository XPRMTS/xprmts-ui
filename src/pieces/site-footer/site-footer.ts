import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

/** Links, and the browser's own. It is here so that every piece mounts the same way. */
export const mount = createMount(defaults, () => ({}));
