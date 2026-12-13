import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

/** The name of a key. Nothing in it needs a script. */
export const mount = createMount(defaults, () => ({}));
