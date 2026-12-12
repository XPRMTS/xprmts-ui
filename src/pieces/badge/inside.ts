import { mount } from "./badge.ts";

/**
 * Mounts every `xpui-badge` inside an element, for as long as the piece around them lives: give it that piece's own `signal`.
 * Each one answers `to("ready")`.
 */
export function mountBadges(root: ParentNode, signal: AbortSignal): readonly ReturnType<typeof mount>[] {
  return [...root.querySelectorAll<HTMLElement>(".xpui-badge")].map((badge) => {
    const copy = mount(badge);
    signal.addEventListener("abort", copy.destroy);
    return copy;
  });
}
