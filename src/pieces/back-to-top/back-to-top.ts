import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";

export const defaults = {
  /** How many screens down the page has to be before the button comes. */
  after: 1,
  /** A selector for a scroller of its own. Empty is the page. */
  scroller: "" as string | HTMLElement,
};

/** The counter changes this often at most, so it reads as numbers going by and not as a blur. */
const STEP_MS = 120;
/** A finger or a wheel that comes while the page runs back, or a scroll that no frame of ours made, ends the run. */
const OWN_PX = 2;

/** The share of the way down, in whole percent. A page with no room to scroll is at its start. */
export const shareOf = (top: number, room: number): number => (room > 0 ? Math.min(100, Math.max(0, Math.round((top / room) * 100))) : 0);

/**
 * A button that waits until there is something to return to, shows how far down you are, and runs the page back on a spring.
 * It never holds a scroll that someone else has taken: a wheel, a touch, a key or the scrollbar ends the run where they are.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const doc = root.ownerDocument;
  const view = doc.defaultView!;
  const named = typeof options.scroller === "string" ? (options.scroller ? doc.querySelector<HTMLElement>(options.scroller) : null) : options.scroller;
  const area = named ?? doc.scrollingElement ?? doc.documentElement;
  const hears: EventTarget = named ?? view;
  const link = root.querySelector<HTMLAnchorElement>(".xpui-back-to-top__link")!;
  const count = root.querySelector<HTMLElement>(".xpui-back-to-top__share")!;

  mountButtons(root, signal);
  root.setAttribute("data-xpui-ready", "");

  let wanted = false;
  let said = -1;
  let last = -Infinity;
  let frame = 0;
  let running = false;
  let at = 0;

  const appear = createSprings({ root, motion, signal }, { in: 0 }, ({ in: now }) => {
    root.style.setProperty("--xpui-back-to-top-in", String(now));
    root.toggleAttribute("data-xpui-shown", now > 0);
  });

  const back = createSprings({ root, motion, signal }, { y: 0 }, ({ y }) => {
    if (!running) return;
    if (Math.abs(area.scrollTop - at) > OWN_PX) return halt(); // the scrollbar, or a page that moved by itself
    at = y;
    area.scrollTo({ top: y, behavior: "instant" });
    if (y === 0) {
      running = false;
      land();
    }
  });

  function halt(): void {
    if (!running) return;
    running = false;
    top = undefined; // a finger or a wheel has the page now: focus stays where it is
    back.set({ y: area.scrollTop });
  }

  function look(now: number): void {
    frame = 0;
    const down = area.scrollTop;
    const high = area.clientHeight * options.after;
    const should = down > (wanted ? high * 0.8 : high); // it leaves a little later than it came, so it never flickers on the line
    if (should !== wanted) {
      const first = said < 0;
      wanted = should;
      if (first) appear.set({ in: should ? 1 : 0 });
      else appear.to({ in: should ? 1 : 0 }, springs.turn);
    }
    const share = shareOf(down, area.scrollHeight - area.clientHeight);
    if (share === said) return;
    if (now - last < STEP_MS && said >= 0) return ask(); // the last number still comes, a moment later
    said = share;
    last = now;
    count.textContent = `${share}%`;
  }
  function ask(): void {
    frame ||= view.requestAnimationFrame(look);
  }

  hears.addEventListener("scroll", ask, { passive: true, signal });
  view.addEventListener("resize", ask, { signal });
  for (const type of ["wheel", "touchstart", "keydown"]) hears.addEventListener(type, halt, { passive: true, signal });

  /** For keyboard users, as after the plain link: the focus lands on the top once the run is over. It never moves a page that someone else took. */
  let top: HTMLElement | undefined;
  let added: HTMLElement | undefined;
  function land(): void {
    if (!top) return;
    if (!top.hasAttribute("tabindex")) {
      added = top;
      top.tabIndex = -1;
      top.addEventListener("blur", clean, { once: true, signal });
    }
    top.focus({ preventScroll: true });
    top = undefined;
  }
  function clean(): void {
    added?.removeAttribute("tabindex");
    added = undefined;
  }

  root.addEventListener("click", (press) => {
    if (!(press.target as Element).closest(".xpui-back-to-top__button")) return;
    top = doc.getElementById(link.getAttribute("href")?.slice(1) ?? "") ?? named ?? doc.body;
    running = true;
    at = area.scrollTop;
    back.set({ y: at });
    back.to({ y: 0 }, springs.glide, { y: 1 }); // runs until half a pixel is left, so a long page ends as softly as a short one; reduced movement lands at once
  }, { signal });

  look(-Infinity);
  signal.addEventListener("abort", () => {
    view.cancelAnimationFrame(frame);
    running = false;
    clean();
    for (const name of ["data-xpui-ready", "data-xpui-shown"]) root.removeAttribute(name);
    root.style.removeProperty("--xpui-back-to-top-in");
    if (!root.getAttribute("style")) root.removeAttribute("style");
    count.textContent = "";
  });

  return {};
});
