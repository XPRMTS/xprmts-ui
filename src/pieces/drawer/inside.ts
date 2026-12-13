import { mount } from "./drawer.ts";

/** Mounts every drawer inside an element, for as long as the piece around them lives: give it that piece's own `signal`. */
export function mountDrawers(root: ParentNode, signal: AbortSignal): void {
  for (const drawer of root.querySelectorAll<HTMLElement>(".xpui-drawer")) {
    const { destroy } = mount(drawer);
    signal.addEventListener("abort", destroy);
  }
}
