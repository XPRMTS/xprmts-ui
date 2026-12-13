import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

/** Drawings. Nothing in them needs a script. */
export const mount = createMount(defaults, () => ({}));
