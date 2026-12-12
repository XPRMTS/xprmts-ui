import { createMount } from "../../../../src/core/runtime/index.ts";
import { mount as mountKnob } from "../knob/knob.ts";

export const defaults = {};

export const mount = createMount(defaults, ({ root, signal }) => {
  const knob = mountKnob(root.querySelector<HTMLElement>(".xpui-knob")!);
  signal.addEventListener("abort", knob.destroy);
  return {};
});
