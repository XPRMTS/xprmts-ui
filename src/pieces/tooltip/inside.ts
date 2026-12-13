import { mount } from "./tooltip.ts";

/** Mounts every row of tools inside an element, for as long as the piece around them lives: give it that piece's own `signal`. */
export function mountTooltips(root: ParentNode, signal: AbortSignal): void {
  for (const row of root.querySelectorAll<HTMLElement>(".xpui-tooltip")) {
    const { destroy } = mount(row);
    signal.addEventListener("abort", destroy);
  }
}
