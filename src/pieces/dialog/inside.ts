import { mount } from "./dialog.ts";

/** Mounts every dialog inside an element, for as long as the piece around them lives: give it that piece's own `signal`. */
export function mountDialogs(root: ParentNode, signal: AbortSignal): void {
  for (const dialog of root.querySelectorAll<HTMLElement>(".xpui-dialog")) {
    const { destroy } = mount(dialog);
    signal.addEventListener("abort", destroy);
  }
}
