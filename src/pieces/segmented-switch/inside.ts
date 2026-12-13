import { mount } from "./segmented-switch.ts";

/** Mounts every segmented switch inside an element, for as long as the piece around them lives: give it that piece's own `signal`. */
export function mountSegmentedSwitches(root: ParentNode, signal: AbortSignal): void {
  for (const one of root.querySelectorAll<HTMLElement>(".xpui-segmented-switch")) {
    const { destroy } = mount(one);
    signal.addEventListener("abort", destroy);
  }
}
