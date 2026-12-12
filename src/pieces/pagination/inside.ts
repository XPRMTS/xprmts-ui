import { mount } from "./pagination.ts";

/** Mounts every row of pages inside an element, for as long as the piece around them lives: give it that piece's own `signal`. */
export function mountPagination(root: ParentNode, signal: AbortSignal): void {
  for (const row of root.querySelectorAll<HTMLElement>(".xpui-pagination")) {
    const { destroy } = mount(row);
    signal.addEventListener("abort", destroy);
  }
}
