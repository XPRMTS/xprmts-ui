import { mount } from "./button.ts";

/** Mounts every button inside an element, for as long as the piece around them lives: give it that piece's own `signal`. */
export function mountButtons(root: ParentNode, signal: AbortSignal): void {
  for (const button of root.querySelectorAll<HTMLElement>(".xpui-button")) {
    const { destroy } = mount(button);
    signal.addEventListener("abort", destroy);
  }
}
