import { announce, prepareAnnounce } from "../../behaviours/announce.ts";
import { ownId, putBack } from "../../behaviours/attributes.ts";
import { focusedFrom } from "../../behaviours/dismiss.ts";
import { onKeys, onPull, onSides, type Way } from "../../behaviours/gestures.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";

export const defaults = {};

/** What the root sends. Only the hand sends them, never a call. */
export const events = {
  /** Another picture is shown: `detail.index`, and `detail.by` is "pull", "tap", "key" or "press". */
  step: "xpui-touch-gestures-step",
  /** The sheet went: `detail.by` is "pull", "key" or "press". */
  close: "xpui-touch-gestures-close",
} as const;

type By = "pull" | "tap" | "key" | "press" | "call";

/** Pulled up, the sheet rises no further than the room it has below its edge (`--xpui-touch-gestures-below`). */
const BELOW = 24;

/**
 * One picture stack and one sheet over it, both on the shared gestures (behaviours/gestures.ts): lean and flick the pictures,
 * tap a side, pull the sheet down. Previous and Next, the arrows and Escape do the same. Less movement: nothing leans, and every
 * step fades.
 */
export const mount = createMount(defaults, (context) => {
  const { root, signal } = context;
  const stage = root.querySelector<HTMLElement>(".xpui-touch-gestures__stage")!;
  const stack = root.querySelector<HTMLElement>(".xpui-touch-gestures__stack")!;
  const plates = [...root.querySelectorAll<HTMLElement>(".xpui-touch-gestures__plate")];
  const sheet = root.querySelector<HTMLElement>(".xpui-touch-gestures__sheet")!;
  const about = root.querySelector<HTMLElement>(".xpui-touch-gestures__about")!;
  const back = root.querySelector<HTMLButtonElement>(".xpui-touch-gestures__back")!;
  const next = root.querySelector<HTMLButtonElement>(".xpui-touch-gestures__next")!;
  const count = root.querySelector<HTMLElement>(".xpui-touch-gestures__count")!;
  const now = count.querySelector<HTMLElement>(".xpui-touch-gestures__now")!;
  const written = now.textContent;
  const last = plates.length - 1;
  const rail = root.querySelector<HTMLElement>(".xpui-touch-gestures__rail");
  const stops = [...root.querySelectorAll<HTMLElement>(".xpui-touch-gestures__jump")];
  let index = 0;
  let isOpen = false;
  /** Where a pull caught it, still on its way: it leans from there. */
  let caught: { at?: number; open?: number } = {};
  /** The writing direction, read as a pull begins. */
  let side: Way = 1;
  /** While the sheet is open: Escape is its own before anything around the piece hears it. */
  let opened: AbortController | undefined;
  /** A button that took the focus from one that came to rest: the Enter still held down there presses nothing here. */
  let handed: Element | undefined;

  putBack(signal, [[root, "data-xpui-live"], [sheet, "hidden", "id"], [about, "aria-expanded", "aria-controls"], [back, "disabled"], [next, "disabled"], ...stops.map((stop) => [stop, "aria-pressed"] as const), ...plates.map((plate) => [plate, "aria-hidden"] as const)]);
  root.setAttribute("data-xpui-live", "");
  about.setAttribute("aria-controls", ownId(sheet));
  signal.addEventListener("abort", () => {
    now.textContent = written;
    rail?.style.removeProperty("--xpui-touch-gestures-at");
    stack.style.removeProperty("--xpui-touch-gestures-inset");
    stack.style.removeProperty("--xpui-touch-gestures-at");
    sheet.style.removeProperty("--xpui-touch-gestures-open");
  });

  // Respect reduced motion for both the print rail and the sheet.
  const movement = createSprings(context, { at: 0, open: 0 }, ({ at, open }) => {
    stack.style.setProperty("--xpui-touch-gestures-at", String(at));
    // Keep the first and last prints flush with the edges and center the others.
    const inset = last ? Math.min(1, Math.max(0, at)) + Math.min(1, Math.max(0, at - last + 1)) : 1;
    stack.style.setProperty("--xpui-touch-gestures-inset", String(inset));
    rail?.style.setProperty("--xpui-touch-gestures-at", String(Math.max(0, Math.min(last, at))));
    sheet.style.setProperty("--xpui-touch-gestures-open", String(open));
    if (!isOpen && open === 0) sheet.toggleAttribute("hidden", true);
  });

  /** 1 where the page is written from the left, -1 from the right. */
  const dir = (): Way => (root.ownerDocument.defaultView?.getComputedStyle(root).direction === "rtl" ? -1 : 1);
  const tell = (name: string, detail: object): void => void root.dispatchEvent(new CustomEvent(name, { detail }));
  const show = (): void => {
    now.textContent = String(index + 1);
    stops.forEach((stop, i) => stop.setAttribute("aria-pressed", String(i === index)));
    plates.forEach((plate, i) => plate.setAttribute("aria-hidden", String(i !== index)));
    // at an end its button rests; the focus it had goes to the other one, never to the page
    const had = focusedFrom(root);
    back.toggleAttribute("disabled", index === 0);
    next.toggleAttribute("disabled", index === last);
    for (const [rests, other] of [[back, next], [next, back]] as const) {
      if (had !== rests || !rests.hasAttribute("disabled")) continue;
      other.focus({ preventScroll: true });
      handed = other;
    }
  };

  /** Forward is 1. Gives whether there was a picture that way. */
  function step(forward: Way, by: By): boolean {
    return go(index + forward, by);
  }
  function go(to: number, by: By): boolean {
    if (to === index || to < 0 || to > last) return false;
    index = to;
    show();
    movement.to({ at: index }, springs.settle, { at: stack.offsetWidth });
    if (by === "call") return true;
    announce(root, `${plates[index]!.getAttribute("aria-label")}, ${count.textContent}`);
    tell(events.step, { index, by });
    return true;
  }

  function open(): void {
    if (isOpen) return;
    isOpen = true;
    sheet.toggleAttribute("hidden", false);
    about.setAttribute("aria-expanded", "true");
    movement.to({ open: 1 }, springs.sheet, { open: sheet.offsetHeight });
    opened = new AbortController();
    // first of all, so that a dialog the piece stands in stays open: only with the focus in the piece
    root.ownerDocument.defaultView?.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || !root.contains(focusedFrom(root))) return;
      event.preventDefault();
      if (!event.repeat) close("key");
    }, { signal: AbortSignal.any([signal, opened.signal]), capture: true });
  }
  function close(by: By): boolean {
    if (!isOpen) return false;
    isOpen = false;
    opened?.abort();
    about.setAttribute("aria-expanded", "false");
    movement.to({ open: 0 }, springs.sheet, { open: sheet.offsetHeight });
    if (by !== "call") tell(events.close, { by });
    return true;
  }

  // the pictures: lean, flick, a side, the arrows
  const reduced = (): boolean => context.motion.reduced;
  onPull(stack, signal, {
    axis: "x",
    reduced,
    can: () => ((side = dir()), true),
    ways: () => ([-1, 1] as const).filter((way) => index - way * side >= 0 && index - way * side <= last),
    move: (lean, size) => movement.set({ at: (caught.at ??= movement.now.at) - (lean / size) * side }),
    end(way, _, size) {
      caught = {};
      if (way === 0 || !step((-way * side) as Way, "pull")) movement.to({ at: index }, springs.settle, { at: size });
    },
  });
  onSides(stack, signal, (way) => void step((way * dir()) as Way, "tap"));
  stops.forEach((stop, i) => stop.addEventListener("click", () => go(i, "press"), { signal }));
  back.addEventListener("click", () => step(-1, "press"), { signal });
  next.addEventListener("click", () => step(1, "press"), { signal });
  root.addEventListener("keydown", (event) => event.repeat && event.target === handed && event.preventDefault(), { signal, capture: true });
  root.addEventListener("keyup", () => (handed = undefined), { signal });
  onKeys(stage, signal, {
    ArrowLeft: () => step((-dir()) as Way, "key"),
    ArrowRight: () => step(dir(), "key"),
  });

  // the sheet: pulled down it goes
  onPull(sheet, signal, {
    axis: "y",
    reduced,
    within: stage, // the sheet goes with the hand: the hand is measured where it stands
    can: (way) => isOpen && way === 1, // a thumb that pushes up scrolls the page; one on its way out is gone already
    ways: () => [1],
    follow: 1,
    move: (lean, size) => isOpen && movement.set({ open: (caught.open ??= movement.now.open) - Math.max(lean, -BELOW) / size }),
    end(way, _, size) {
      caught = {};
      // closed by a key under the hand, it goes on going
      if (way !== 1 || !close("pull")) movement.to({ open: isOpen ? 1 : 0 }, springs.sheet, { open: size });
    },
  });
  about.addEventListener("click", () => (isOpen ? close("press") : open()), { signal });

  mountButtons(root, signal);
  prepareAnnounce(context);
  movement.set({ at: 0, open: 0 });
  show();

  return {
    /** The picture shown, from 0. */
    get index(): number {
      return index;
    },
    /** One picture on, 1, or back, -1. Gives whether there was one. */
    step: (forward: Way): boolean => step(forward, "call"),
    open,
    close: (): boolean => close("call"),
    /** The first picture and no sheet, at once. */
    reset(): void {
      index = 0;
      isOpen = false;
      opened?.abort();
      about.setAttribute("aria-expanded", "false");
      movement.set({ at: 0, open: 0 });
      show();
    },
  };
});
