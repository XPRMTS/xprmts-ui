import { mount } from "./tabs.ts";

/** Mounts all tabs inside an element, for as long as the piece around them lives: give it that piece's own `signal`. */
export function mountTabs(root: ParentNode, signal: AbortSignal): void {
  for (const tabs of root.querySelectorAll<HTMLElement>(".xpui-tabs")) {
    const { destroy } = mount(tabs);
    signal.addEventListener("abort", destroy);
  }
}
