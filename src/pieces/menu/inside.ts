import { mount } from "./menu.ts";

/** Mounts every menu inside an element, for as long as the piece around them lives: give it that piece's own `signal`. */
export function mountMenus(root: ParentNode, signal: AbortSignal): void {
  for (const menu of root.querySelectorAll<HTMLElement>(".xpui-menu")) {
    const { destroy } = mount(menu);
    signal.addEventListener("abort", destroy);
  }
}
