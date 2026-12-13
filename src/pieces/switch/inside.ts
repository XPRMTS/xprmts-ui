import { mount } from "./switch.ts";

/** Mounts every switch inside an element, for as long as the piece around them lives: give it that piece's own `signal`. */
export function mountSwitches(root: ParentNode, signal: AbortSignal): void {
  for (const one of root.querySelectorAll<HTMLElement>(".xpui-switch")) {
    const { destroy } = mount(one);
    signal.addEventListener("abort", destroy);
  }
}
