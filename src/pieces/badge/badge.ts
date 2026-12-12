import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

/** A badge is words and a stylesheet. This is here so that it mounts like every other piece; a page can leave it out. */
export const mount = createMount(defaults, () => ({}));
