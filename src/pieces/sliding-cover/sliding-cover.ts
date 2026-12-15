import { onPull, type Way } from "../../behaviours/gestures.ts";
import { ownId, putBack } from "../../behaviours/attributes.ts";
import { fading } from "../../behaviours/opener.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";

export const defaults = {};

/** What it tells the page, on its root: `detail.open` says where the cover is going. */
export const events = { toggle: "xpui-sliding-cover-toggle" } as const;

/**
 * A cover that slides off sideways like the dark slide of a plate camera, with the content already there beneath it, and comes
 * back by the side it left. The button says `aria-expanded`; what is covered is `inert`. Which side, and the mirror on a page
 * written from the right, are the stylesheet's. Without the script there is no cover at all and the content stands open.
 */
export const mount = createMount(defaults, (context) => {
  const { root, signal } = context;
  const part = (name: string): HTMLElement => root.querySelector<HTMLElement>(`.xpui-sliding-cover__${name}`)!;
  const [button, content, plate] = [part("button"), part("content"), part("plate")];
  let isOpen = button.getAttribute("aria-expanded") === "true";

  putBack(signal, [[root, "data-xpui-ready", "data-xpui-open"], [button, "aria-expanded", "aria-controls"], [content, "id", "inert"], [plate, "inert"]]);
  mountButtons(root, signal);
  button.setAttribute("aria-controls", ownId(content));

  // fading: asked for less movement the cover still goes, as a fade in its place (the stylesheet leaves out the way)
  const slide = createSprings(fading(context), { open: +isOpen }, ({ open }) => root.style.setProperty("--xpui-sliding-cover-open", String(open)));

  const stage = part("stage");
  const peek = root.getAttribute("data-xpui-position") === "peek" ? 0.34 : 0;
  const settle = () => slide.to({ open: isOpen ? 1 : peek }, springs.sheet, { open: plate.offsetWidth || 1 });
  function set(open: boolean, atOnce = false): void {
    if (open === isOpen && !atOnce) return;
    isOpen = open;
    root.toggleAttribute("data-xpui-open", open);
    button.setAttribute("aria-expanded", String(open));
    content.toggleAttribute("inert", !open); // covered, Tab goes past it, and so does a screen reader
    plate.toggleAttribute("inert", open);
    if (atOnce) return slide.set({ open: open ? 1 : peek });
    settle();
    root.dispatchEvent(new CustomEvent(events.toggle, { bubbles: true, detail: { open } }));
  }

  // The stage stays still under the hand, even when a spring is interrupted.
  let origin = 0;
  const direction = (): Way => (root.getAttribute("data-xpui-side") === "start") !== root.matches(":dir(rtl)") ? -1 : 1;
  onPull(stage, signal, {
    axis: "x", follow: 1, reduced: () => context.motion.reduced,
    can: () => { origin = slide.now.open; return true; },
    ways: () => [isOpen ? -direction() as Way : direction()],
    move: (x, size) => slide.set({ open: Math.max(0, Math.min(1, origin + direction() * x / Math.max(1, size))) }),
    end: (way) => way ? set(!isOpen) : settle(),
  });
  stage.addEventListener("click", (event) => {
    if (event.defaultPrevented || (event.target as Element).closest("a,button,input,select,textarea,[contenteditable]")) return;
    set(!isOpen);
  }, { signal });

  // Enter held down would press again and again, and the cover would go back and forth
  button.addEventListener("keydown", (key) => key.repeat && key.preventDefault(), { signal });
  button.addEventListener("click", () => set(!isOpen), { signal });
  root.setAttribute("data-xpui-ready", "");
  set(isOpen, true);
  signal.addEventListener("abort", () => {
    root.style.removeProperty("--xpui-sliding-cover-open");
    if (!root.getAttribute("style")) root.removeAttribute("style");
  });

  return {
    get isOpen() {
      return isOpen;
    },
    open: () => set(true),
    close: () => set(false),
  };
});
