import { createMount } from "../../../../src/core/runtime/index.ts";
import { mount as mountPanel } from "../panel/panel.ts";

export const defaults = {};

export const mount = createMount(defaults, ({ root, signal }) => {
  const panel = mountPanel(root.querySelector<HTMLElement>(".xpui-panel")!);
  signal.addEventListener("abort", panel.destroy);
  return {};
});
