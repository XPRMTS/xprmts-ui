import { mount } from "./toast.ts";

/** Mounts the place for messages inside an element, for as long as the piece around it lives: give it that piece's own `signal`. */
export function mountToast(root: ParentNode, signal: AbortSignal): ReturnType<typeof mount> | undefined {
  const place = root.querySelector<HTMLElement>(".xpui-toast");
  if (!place) return undefined;
  const toast = mount(place);
  signal.addEventListener("abort", toast.destroy);
  return toast;
}
