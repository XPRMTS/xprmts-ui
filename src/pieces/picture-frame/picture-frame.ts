import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

/** Says how the loading goes, and the stylesheet does the rest. Without it the picture is simply there when it is there. */
export const mount = createMount(defaults, ({ root, signal }) => {
  const picture = root.querySelector<HTMLImageElement>(".xpui-picture-frame__picture")!;

  function look(): void {
    if (!picture.complete) root.setAttribute("data-xpui-state", "loading");
    else if (picture.naturalWidth === 0) root.setAttribute("data-xpui-state", "failed");
    else root.removeAttribute("data-xpui-state");
  }
  for (const news of ["load", "error"]) picture.addEventListener(news, look, { signal });
  look();
  signal.addEventListener("abort", () => root.removeAttribute("data-xpui-state"));

  return {
    /** Shows another picture in the same place, or tries the same one again. */
    show(src: string = picture.src): void {
      picture.src = src;
      look();
    },
  };
});
