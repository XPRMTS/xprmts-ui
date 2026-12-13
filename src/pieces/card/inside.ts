import { mount } from "./card.ts";

/** Mounts every card inside an element, for as long as what is around them lives: give it that piece's own `signal`. */
export function mountCards(root: ParentNode, signal: AbortSignal): readonly ReturnType<typeof mount>[] {
  return [...root.querySelectorAll<HTMLElement>(".xpui-card")].map((card) => {
    const copy = mount(card);
    signal.addEventListener("abort", copy.destroy);
    return copy;
  });
}
