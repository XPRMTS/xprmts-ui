import { createMount } from "../../core/runtime/index.ts";
import { readLight } from "./light.ts";

export const defaults = {};

/**
 * Lights the picture from behind with its own colours while it is pointed at, pressed or (in the stylesheet) focused.
 * The picture itself is never touched.
 */
export const mount = createMount(defaults, ({ root, signal }) => {
  const picture = root.querySelector("img")!;
  const spill = root.ownerDocument.createElement("canvas");
  spill.className = "xpui-card__spill";
  spill.ariaHidden = "true";
  picture.before(spill);
  signal.addEventListener("abort", () => {
    spill.remove();
    light(false);
  });

  const light = (on: boolean): void => void root.toggleAttribute("data-xpui-lit", on);
  const read = (): void => readLight(picture, spill);
  if (picture.complete && picture.naturalWidth > 0) read();
  picture.addEventListener("load", read, { signal });

  root.addEventListener("pointerenter", () => light(true), { signal });
  root.addEventListener("pointercancel", () => light(false), { signal }); // the finger is scrolling
  root.addEventListener("pointerleave", ({ pointerType }) => {
    if (pointerType === "mouse") return light(false);
    // a tap is shorter than the lamp takes to catch: let it catch, then go out
    void Promise.allSettled(spill.getAnimations().map(({ finished }) => finished)).then(() => light(false));
  }, { signal });
  return {};
});
