import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

/** The styles are all in the stylesheet. Nothing here runs, and a page can leave the script out. */
export const mount = createMount(defaults, () => ({}));
