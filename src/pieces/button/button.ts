import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

/** The front of the heat stands at this part of its circle, so the circle has to reach a little past the far corner. */
const FRONT = 0.8;

/** Warms the fill from the point that is touched for as long as it is held. The click itself is the browser's own. */
export const mount = createMount(defaults, ({ root, signal }) => {
  let cool: (() => void) | undefined;

  const isWorking = (): boolean => root.getAttribute("aria-busy") === "true";
  const isOff = (): boolean => isWorking() || root.matches(":disabled");

  /** Each press has its own patch, so one that is still cooling stays where it was. Without a point it starts in the middle. */
  function warm(at?: { readonly clientX: number; readonly clientY: number }): void {
    cool?.();
    const box = root.getBoundingClientRect();
    const x = at ? at.clientX - box.left : box.width / 2;
    const y = at ? at.clientY - box.top : box.height / 2;
    const reach = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y)) / FRONT;

    const heat = root.ownerDocument.createElement("span");
    heat.className = "xpui-button__press";
    heat.ariaHidden = "true";
    heat.style.setProperty("--xpui-button-x", `${x}px`);
    heat.style.setProperty("--xpui-button-y", `${y}px`);
    heat.style.setProperty("--xpui-button-reach", `${reach * 2}px`);
    root.append(heat);
    void heat.offsetWidth; // seen cold once, so that it has something to warm from
    heat.setAttribute("data-xpui-warm", "");

    cool = () => {
      cool = undefined;
      heat.removeAttribute("data-xpui-warm");
      void Promise.allSettled(heat.getAnimations({ subtree: true }).map(({ finished }) => finished)).then(() => heat.remove());
    };
  }

  root.addEventListener("pointerdown", (press) => {
    if (press.isPrimary && press.button === 0 && !isOff()) warm(press);
  }, { signal });
  root.addEventListener("keydown", ({ key, repeat }) => {
    if ((key === "Enter" || key === " ") && !repeat && !isOff()) warm();
  }, { signal });
  for (const end of ["pointerup", "pointercancel", "pointerleave", "keyup", "blur"]) root.addEventListener(end, () => cool?.(), { signal });

  // a working button keeps the focus, so it is not `disabled`: it swallows the press instead
  root.addEventListener("click", (press) => {
    if (!isWorking()) return;
    press.preventDefault();
    press.stopImmediatePropagation();
  }, { signal, capture: true });

  signal.addEventListener("abort", () => {
    for (const heat of root.querySelectorAll(".xpui-button__press")) heat.remove();
  });

  return {
    /** Shows the working words and refuses presses until it is turned off again. */
    setWorking(on: boolean): void {
      if (on) cool?.();
      for (const name of ["aria-busy", "aria-disabled"]) {
        if (on) root.setAttribute(name, "true");
        else root.removeAttribute(name);
      }
    },
  };
});
