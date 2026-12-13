import { mount } from "./popover.ts";

/** Mounts every popover inside an element, for as long as the piece around them lives: give it that piece's own `signal`. */
export function mountPopovers(root: ParentNode, signal: AbortSignal): void {
  for (const popover of root.querySelectorAll<HTMLElement>(".xpui-popover")) {
    const { destroy } = mount(popover);
    signal.addEventListener("abort", destroy);
  }
}
