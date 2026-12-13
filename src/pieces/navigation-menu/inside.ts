import { mount } from "./navigation-menu.ts";

/** Mounts every navigation inside an element, for as long as the piece around them lives. */
export function mountNavigation(root: ParentNode, signal: AbortSignal): ReturnType<typeof mount>[] {
  return [...root.querySelectorAll<HTMLElement>(".xpui-navigation-menu")].map((one) => {
    const navigation = mount(one);
    signal.addEventListener("abort", navigation.destroy);
    return navigation;
  });
}
