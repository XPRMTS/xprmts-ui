import { mount } from "./alert.ts";

/** Mounts every alert inside an element, for as long as the piece around them lives: give it that piece's own `signal`. */
export function mountAlerts(root: ParentNode, signal: AbortSignal): readonly ReturnType<typeof mount>[] {
  return [...root.querySelectorAll<HTMLElement>(".xpui-alert")].map((alert) => {
    const copy = mount(alert);
    signal.addEventListener("abort", copy.destroy);
    return copy;
  });
}
