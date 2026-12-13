import { mount } from "./breadcrumb.ts";

/** Mounts every breadcrumb inside an element, for as long as the piece around them lives. */
export function mountBreadcrumbs(root: ParentNode, signal: AbortSignal): void {
  for (const one of root.querySelectorAll<HTMLElement>(".xpui-breadcrumb")) signal.addEventListener("abort", mount(one).destroy);
}
