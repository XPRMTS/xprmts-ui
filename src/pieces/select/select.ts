import { createMount } from "../../core/runtime/index.ts";
import { mountFields } from "../form-field/inside.ts";

export const defaults = {};

/** The select is the browser's own, list and keys and all. The field round it says when something is missing. */
export const mount = createMount(defaults, ({ root, signal }) => {
  const { setWrong, check } = mountFields(root, signal)[0]!;
  return { setWrong, check };
});
