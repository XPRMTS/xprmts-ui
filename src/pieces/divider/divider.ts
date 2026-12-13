import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

/** A line, and perhaps a word. Nothing in it needs a script. */
export const mount = createMount(defaults, () => ({}));
