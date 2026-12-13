import { putBack } from "../../behaviours/attributes.ts";
import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

export const mount = createMount(defaults, ({ root, signal }) => {
  const view = root.querySelector<HTMLElement>(".xpui-scroll-area__view")!;
  const content = view.querySelector<HTMLElement>(".xpui-scroll-area__content")!;
  const page = root.ownerDocument.defaultView!;
  const more = "data-xpui-more";
  putBack(signal, [[root, more]]);

  function measure(): void {
    const { scrollLeft, scrollTop, scrollWidth, scrollHeight, clientWidth, clientHeight } = view;
    const width = scrollWidth - clientWidth;
    const height = scrollHeight - clientHeight;
    // RTL starts at zero on the right. Safari can overshoot either end.
    const left = width > 0 && page.getComputedStyle(view).direction === "rtl" ? width + scrollLeft : scrollLeft;
    const edges = [];
    if (height > 0 && scrollTop > 0.5) edges.push("top");
    if (height > 0 && height - scrollTop > 0.5) edges.push("bottom");
    if (width > 0 && left > 0.5) edges.push("left");
    if (width > 0 && width - left > 0.5) edges.push("right");
    const next = edges.join(" ");
    if (root.getAttribute(more) !== next) root.setAttribute(more, next);
  }

  view.addEventListener("scroll", measure, { passive: true, signal });
  const sizes = new page.ResizeObserver(measure);
  sizes.observe(view);
  sizes.observe(content);
  signal.addEventListener("abort", () => sizes.disconnect());
  measure();
  return { view };
});
