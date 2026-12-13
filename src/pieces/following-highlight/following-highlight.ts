import { createSprings } from "../../behaviours/springs.ts";
import { createMount, isByKey } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

export const defaults = {};

const LINK = "a[href], button";
/** One unit is one pixel: a glide runs until less than half a pixel is left. */
const PIXELS = { x: 1, y: 1, w: 1, h: 1 } as const;

/**
 * One patch of light under each group of links (`.xpui-following-highlight__group`, or the root itself). It goes to the link
 * a real pointer is over or the keyboard is on, glides to the next, and goes out softly when both have left. A finger moves nothing.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const page = root.ownerDocument;
  const found = [...root.querySelectorAll<HTMLElement>(".xpui-following-highlight__group")];
  const lights = (found.length > 0 ? found : [root]).map(follow);

  function follow(group: HTMLElement) {
    const plate = page.createElement("span");
    plate.className = "xpui-following-highlight__plate";
    plate.ariaHidden = "true";
    const links = (): HTMLElement[] => [...group.querySelectorAll<HTMLElement>(LINK)];
    const rectOf = (link: HTMLElement) => ({ x: link.offsetLeft, y: link.offsetTop, w: link.offsetWidth, h: link.offsetHeight });
    const light = createSprings({ root: group, motion, signal }, { x: 0, y: 0, w: 0, h: 0 }, (now) => {
      for (const [name, value] of Object.entries(now)) plate.style.setProperty(`--xpui-following-highlight-${name}`, `${value}px`);
    });
    const isOn = (): boolean => group.hasAttribute("data-xpui-lit");
    let at: HTMLElement | undefined; // where the light is, also while it goes out
    let near: HTMLElement | undefined; // under a real pointer

    function go(link: HTMLElement): void {
      // what has faded out wholly begins under the pointer. What is still to be seen glides from where it stands
      const gone = !at || (!isOn() && !(Number(page.defaultView!.getComputedStyle(plate).opacity) > 0.01));
      at = link;
      group.setAttribute("data-xpui-lit", "");
      if (gone) light.set(rectOf(link));
      else light.to(rectOf(link), springs.track, PIXELS);
    }
    /** The pointer is gone: the light stays with the key, or goes out. */
    function rest(): void {
      const key = group.querySelector<HTMLElement>(":focus-visible");
      const goal = near ?? (key && isByKey(key) ? key : undefined);
      if (goal) go(goal);
      else group.removeAttribute("data-xpui-lit");
    }
    const linkOf = ({ target }: Event): HTMLElement | undefined => (target as Element).closest<HTMLElement>(LINK) ?? undefined;
    const handle = (type: string, hear: (event: never) => void): void => group.addEventListener(type, hear as EventListener, { signal });

    handle("pointerover", (event: PointerEvent) => {
      const link = linkOf(event);
      if (link && group.contains(link) && event.pointerType !== "touch") go((near = link));
    });
    handle("pointerleave", (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      near = undefined;
      rest();
    });
    handle("focusin", (event: FocusEvent) => {
      const link = linkOf(event);
      if (link && isByKey(link)) go(link);
    });
    handle("focusout", ({ relatedTarget }: FocusEvent) => {
      if (group.contains(relatedTarget as Node | null)) return;
      if (near) go(near);
      else group.removeAttribute("data-xpui-lit");
    });

    // other widths or words while it is lit: it is there at once
    const sizes = new (page.defaultView!.ResizeObserver)(() => void (at && isOn() && light.set(rectOf(at))));
    for (const one of [group, ...links()]) sizes.observe(one);
    group.prepend(plate);
    group.setAttribute("data-xpui-following", "");
    signal.addEventListener("abort", () => {
      sizes.disconnect();
      plate.remove();
      group.removeAttribute("data-xpui-lit");
      group.removeAttribute("data-xpui-following");
    });
    return { go, rest, links };
  }

  return {
    /** Puts the light on link `link` (from 0) of group `group` (from 0), as if it were pointed at. Without a link it goes back to what the pointer or the key is on, or out. */
    show(link?: number, group = 0): void {
      const one = lights[group];
      const to = link === undefined ? undefined : one?.links()[link];
      if (signal.aborted || !one) return;
      if (to) one.go(to);
      else one.rest();
    },
  };
});
