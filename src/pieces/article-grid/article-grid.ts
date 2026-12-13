import { createMount } from "../../core/runtime/index.ts";
import { mountCards } from "../card/inside.ts";

export const defaults = {};

export const mount = createMount(defaults, ({ root, signal }) => {
  mountCards(root, signal);
  return {};
});
