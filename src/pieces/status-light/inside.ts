import { mount } from "./status-light.ts";

/**
 * Mounts every light inside an element, for as long as the piece around them lives: give it that piece's own `signal`. Each one
 * answers `set("busy")`.
 */
export function mountStatusLights(root: ParentNode, signal: AbortSignal): readonly ReturnType<typeof mount>[] {
  return [...root.querySelectorAll<HTMLElement>(".xpui-status-light")].map((light) => {
    const copy = mount(light);
    signal.addEventListener("abort", copy.destroy);
    return copy;
  });
}
