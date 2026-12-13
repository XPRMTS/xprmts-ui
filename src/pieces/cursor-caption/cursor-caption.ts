import { putBack } from "../../behaviours/attributes.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount, everyFrame } from "../../core/runtime/index.ts";
import type { Spring } from "../../core/spring.ts";
import { springs, times } from "../../tokens/motion.ts";
import { type Box, CURSOR, chooseSide, fits, GEO, LEAD_MAX, placeFor, type Side } from "./where.ts";

/** `keep`: the box the tag stays inside, "screen" or "root". `cursorSize`: the box of the system's cursor in px, where someone has made it larger. */
export const defaults = { keep: "screen", cursorSize: CURSOR };

/** About two frames: how far the screen's own cursor is ahead of anything a page draws. */
const LEAD_S = 0.032;
/** Between two things that have a caption, the tag waits this long before it closes. */
const GRACE_MS = 80;
/** A pointer that has sent nothing for this long is still. */
const STILL_S = 0.05;
/** The first and last pixel of the tag are the plate's edge: its two sides. */
const EDGE = 2;

const FINE = "(hover: hover) and (pointer: fine)";
const ATTRIBUTE = "data-xpui-caption";
const ROOT = "data-xpui-caption-root";
const LIVE = "data-xpui-live";
const OUT = "data-xpui-out";
const WATCHED = ["data-xpui-caption", "disabled", "aria-disabled"];

/** What is pointed at, and the word it gives. */
interface Caption {
  readonly el: HTMLElement;
  readonly text: string;
}

/**
 * A small tag beside the system's pointer that says what a press will do. It is the page's markup that names things
 * (`data-xpui-caption="View"` on anything inside the root); this draws the tag, and only where the main pointer is a mouse or
 * a trackpad. Without one it adds no listener and makes no element. It is for the pointer and never for the keyboard.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const page = root.ownerDocument;
  const view = page.defaultView ?? window;
  const keep: "screen" | "root" = options.keep === "root" ? "root" : "screen";
  const cursor = Number.isFinite(options.cursorSize) ? options.cursorSize : CURSOR;
  const hasRest = root.querySelector(".xpui-cursor-caption__rest") !== null;
  putBack(signal, [[root, ROOT, LIVE]]);
  root.setAttribute(ROOT, "");

  let tag: HTMLElement | undefined;
  let plate!: HTMLElement;
  let word!: HTMLElement;
  let gapRest = 3; // the cut, and where it stands while a button is held: both are tokens, read once
  let gapPressed = -1.34;
  let edge = 1.34;

  let on = false; // the tag is drawn
  let target: HTMLElement | undefined; // what is pointed at
  let shown = ""; // the word in the plate
  let next = ""; // the word that is to follow, once the old one is gone
  let side: Side = "right";
  let wanted: Side = "right";
  let pointer: { x: number; y: number } | undefined;
  let box: Box = { left: 0, top: 0, right: 0, bottom: 0 };
  let vx = 0;
  let lastX = 0;
  let lastAt = 0;
  let idle = 0;
  let isFollowing = false;
  let hushed = false; // a key was pressed: no tag until the pointer moves again
  let pressed = false;
  let inside = false;
  let isDrawing = false;
  let isScrollQueued = false;
  let leaveTimer: ReturnType<typeof setTimeout> | undefined;
  let swapTimer: ReturnType<typeof setTimeout> | undefined;
  let watch: MutationObserver | undefined;
  let attached: AbortController | undefined;
  const widths = new Map<string, number>();
  /** Where the springs are sent: they are asked for the target, never for the end of a run. */
  const goal = { open: 0, width: 0 };

  const sp = createSprings({ root, motion, signal }, { open: 0, width: 0, gap: gapRest, lead: 0 }, () => draw());

  function ensureTag(): void {
    if (tag) return;
    const make = (className: string, ...inside: HTMLElement[]): HTMLElement => {
      const made = page.createElement("span");
      made.className = `xpui-cursor-caption__${className}`;
      made.append(...inside);
      return made;
    };
    word = make("word");
    plate = make("plate", word);
    tag = make("tag", make("slice"), plate);
    tag.setAttribute("popover", "manual");
    tag.setAttribute("aria-hidden", "true"); // the page names each control itself: this never is the name
    root.append(tag);
    const tokens = view.getComputedStyle(tag);
    const read = (name: string, fallback: number): number => parseFloat(tokens.getPropertyValue(name)) || fallback;
    gapRest = read("--xpui-gap-cut", gapRest);
    edge = read("--xpui-panel-edge", edge);
    gapPressed = -edge;
    sp.set({ gap: gapRest });
  }

  const isOpen = (): boolean => tag?.matches(":popover-open") ?? false;
  /** In the top layer, as the tooltip's plate is: a transformed or clipped ancestor and a modal dialog can't hold it. */
  function popOpen(): boolean {
    if (isOpen()) return true;
    try {
      tag?.showPopover();
    } catch {
      return false; // the root is not on a page, or its page can't show it: then there is no tag
    }
    return true;
  }
  function popClose(): void {
    if (isOpen()) tag?.hidePopover();
  }

  function readBox(): void {
    if (keep === "root") {
      const { left, top, right, bottom } = root.getBoundingClientRect();
      box = { left, top, right, bottom };
    } else {
      const html = page.documentElement; // not innerWidth: the scrollbar is not the screen
      box = { left: 0, top: 0, right: html.clientWidth || view.innerWidth, bottom: html.clientHeight || view.innerHeight };
    }
  }

  /** The nearest `data-xpui-caption` above the node, if the walk up reaches this root before it reaches another root's. */
  function captionOf(node: Node | null | undefined): Caption | undefined {
    let found: HTMLElement | undefined;
    let isOurs = false;
    for (let at: Node | null | undefined = node; at; at = at.parentNode ?? (at as ShadowRoot).host) {
      if (at.nodeType !== 1) continue;
      const element = at as HTMLElement;
      if (!found && element.hasAttribute(ATTRIBUTE)) found = element;
      if (element === root) {
        isOurs = true;
        break;
      }
      if (element.hasAttribute(ROOT)) return undefined; // the area of a root inside this one
    }
    if (!found || !isOurs) return undefined;
    const text = (found.getAttribute(ATTRIBUTE) ?? "").trim();
    if (text === "" || text === "none" || isOff(found)) return undefined;
    return { el: found, text };
  }

  /** A control that is switched off, also through something around it: a fieldset, or an ancestor with `aria-disabled`. */
  const isOff = (element: HTMLElement): boolean => element.matches(":disabled") || element.closest('[aria-disabled="true"]') !== null;

  /** Measured once for each word: the word is as wide as it is, whatever the plate's width is while it grows. */
  function measure(text: string): number {
    word.textContent = text;
    const width = Math.ceil(word.offsetWidth) + EDGE * edge;
    widths.set(text, width);
    return width;
  }
  function setWord(text: string): void {
    word.textContent = text;
    word.removeAttribute(OUT);
    shown = text;
  }
  const full = (): number => GEO.slice + gapRest + Math.max(sp.now.width, goal.width);

  function openTo(share: number, spring: Spring): void {
    if (goal.open === share) return;
    goal.open = share;
    sp.to({ open: share }, spring, { open: Math.max(1, sp.now.width) });
  }

  /** From nothing, or nearly shut: the word is there at once, and the plate grows out of the cut. */
  function begin(text: string): void {
    if (!pointer) return;
    let width = widths.get(text);
    if (width === undefined) {
      if (!popOpen()) return;
      width = measure(text);
    }
    const s = chooseSide(pointer.x, GEO.slice + gapRest + width, "right", box, cursor);
    if (s === "none" || !popOpen()) return popClose();
    setWord(text);
    side = wanted = s;
    tag!.setAttribute("data-xpui-side", s);
    on = true;
    pressed = false;
    goal.width = width;
    goal.open = 1;
    // it begins as a plate already, never as a sliver of edge and corners
    sp.set({ width, lead: 0, gap: gapRest, open: motion.reduced ? 1 : Math.min(1, GEO.least / width) });
    sp.to({ open: 1 }, springs.touch, { open: width });
    wake();
  }

  function show(text: string): void {
    if (!pointer) return;
    ensureTag();
    readBox();
    if (!on) return begin(text);
    if (sp.now.open < 0.35) {
      clearTimeout(swapTimer);
      next = "";
      const width = widths.get(text) ?? measure(text);
      setWord(text);
      goal.width = width;
      sp.set({ width });
      openTo(1, springs.touch);
    } else if (text !== shown) {
      // one word gives way to another: the first is gone in 90 ms, then the next comes and the plate turns to its width
      next = text;
      clearTimeout(swapTimer);
      openTo(1, springs.touch);
      if (motion.reduced) swap();
      else {
        word.setAttribute(OUT, "");
        swapTimer = setTimeout(swap, times.press);
      }
    } else {
      next = "";
      clearTimeout(swapTimer);
      word.removeAttribute(OUT);
      openTo(1, springs.touch);
    }
  }

  function swap(): void {
    if (!on || next === "") return;
    const width = widths.get(next) ?? measure(next);
    setWord(next);
    next = "";
    goal.width = width;
    sp.to({ width }, springs.turn, { width: 1 });
  }

  function resolve(node: Node | null | undefined): void {
    const found = hushed ? undefined : captionOf(node);
    if (found && found.el === target && found.text === (next || shown)) return;
    watch?.disconnect();
    watch = undefined;
    if (found) {
      target = found.el;
      watch = new MutationObserver(() => resolve(target));
      watch.observe(target, { attributes: true, attributeFilter: WATCHED });
      clearTimeout(leaveTimer);
      leaveTimer = undefined;
      show(found.text);
    } else {
      target = undefined;
      if (on && leaveTimer === undefined) {
        leaveTimer = setTimeout(() => {
          leaveTimer = undefined;
          close(false);
        }, GRACE_MS);
      }
    }
  }

  /** The plate shuts back into its slice. `now`: at once, with no shutting. What is pointed at stays, if it is, so that the tag can come back. */
  function shut(now: boolean): void {
    if (!on) return;
    if (now || motion.reduced) return turnOff();
    openTo(0, springs.track);
  }

  /** The pointer is off the thing: it is forgotten, and the tag goes. */
  function close(now: boolean): void {
    target = undefined;
    watch?.disconnect();
    watch = undefined;
    clearTimeout(leaveTimer);
    leaveTimer = undefined;
    shut(now);
  }

  function turnOff(): void {
    on = false;
    pressed = false;
    next = "";
    shown = "";
    goal.open = 0;
    clearTimeout(swapTimer);
    word?.removeAttribute(OUT);
    sp.set({ open: 0, lead: 0, gap: gapRest });
    popClose();
    widths.clear();
    if (!inside) root.removeAttribute(LIVE);
  }

  /** Which side the tag is on, and whether it goes. Room that runs out is not drawn into: the tag is gone at once on that side and grows out of the cut on the other. */
  function decide(): void {
    const { x } = pointer!;
    const total = full();
    const s = chooseSide(x, total, side, box, cursor);
    if (s === "none") return shut(true); // the thing stays: with room again, the next move brings the tag back
    if (!fits(side, x, total, box, cursor)) {
      goal.open = 0;
      sp.set({ open: 0 });
      if (next !== "") {
        clearTimeout(swapTimer);
        const width = widths.get(next) ?? measure(next);
        setWord(next);
        next = "";
        goal.width = width;
        sp.set({ width });
      }
      side = wanted = s;
      tag!.setAttribute("data-xpui-side", side);
      if (target) openTo(1, springs.touch);
    } else wanted = s !== side && target ? s : side;
    if (wanted === side) return;
    // room is back on the right: it shuts into its slice, the slice goes to the other side, the plate grows out again
    openTo(0, springs.track);
    if (sp.now.open * sp.now.width < GEO.least - 2) {
      // shut as far as it is drawn: the slice does not hang there alone
      goal.open = 0;
      sp.set({ open: 0 });
      side = wanted;
      tag!.setAttribute("data-xpui-side", side);
      if (target) openTo(1, springs.touch);
    }
  }

  function paint(): void {
    const { open, width, gap, lead } = sp.now;
    const plateWidth = Math.max(0, open * width);
    const total = GEO.slice + gap + plateWidth;
    const all = full();
    const { x, y } = placeFor(pointer!.x, pointer!.y, all, side, lead, box, cursor);
    // the slice stands at the pointer's side: on the left the tag ends there
    const at = side === "right" ? x : x + all - total;
    tag!.style.transform = `translate3d(${at.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    tag!.style.setProperty("--xpui-cursor-caption-gap", `${gap.toFixed(2)}px`);
    plate.style.width = `${plateWidth.toFixed(2)}px`;
    plate.toggleAttribute("data-xpui-shut", plateWidth < GEO.least - 2);
  }

  function draw(): void {
    if (!on || !pointer || isDrawing || signal.aborted) return;
    isDrawing = true;
    try {
      decide();
      if (!on) return;
      // leaving, the slice goes with the plate once that is narrower than it is drawn: it never hangs there alone
      if (goal.open === 0 && !target && sp.now.open * sp.now.width < GEO.least - 2) return turnOff();
      paint();
    } finally {
      isDrawing = false;
    }
  }

  /** Out ahead of the pointer at once, so that the real cursor never reaches the slice, and back on a spring once it slows. */
  function lead(moving: boolean): void {
    const toward = side === "right" ? Math.max(0, vx) : Math.max(0, -vx);
    const ahead = moving ? Math.min(LEAD_MAX, toward * LEAD_S) : 0;
    if (ahead > sp.now.lead) sp.set({ lead: ahead });
    else sp.to({ lead: ahead }, springs.track, { lead: 1 });
  }

  /** One frame callback while the pointer moves, and the lead running back to nothing once it has stopped. */
  function follow(seconds: number): boolean {
    if (!on || signal.aborted) return (isFollowing = false);
    idle += seconds;
    const moving = idle <= STILL_S;
    lead(moving);
    draw();
    if (!moving) vx = 0;
    return (isFollowing = moving);
  }
  function wake(): void {
    idle = 0;
    if (isFollowing || signal.aborted) return;
    isFollowing = true;
    everyFrame(follow, signal);
  }

  // ---- what the pointer does
  /** Only a mouse or a trackpad. A finger takes the tag away at once, and a pen gets none: its tip covers what is under it. */
  function isMouse(event: PointerEvent): boolean {
    if (event.pointerType === "mouse") return true;
    close(true);
    inside = false;
    hushed = true; // the mouse that moves next finds the thing under it again: no pointer comes over it a second time
    return false;
  }
  const hit = (event: Event): Node | undefined => event.composedPath()[0] as Node | undefined;

  function onOver(event: PointerEvent): void {
    if (!isMouse(event)) return;
    pointer = { x: event.clientX, y: event.clientY };
    inside = true;
    if (hasRest) root.setAttribute(LIVE, "");
    resolve(hit(event));
  }
  function onMove(event: PointerEvent): void {
    if (!isMouse(event)) return;
    const { timeStamp: at, clientX: x, clientY: y } = event;
    if (lastAt && at > lastAt) {
      const speed = ((x - lastX) / (at - lastAt)) * 1000;
      vx = at - lastAt > STILL_S * 1000 ? speed : vx * 0.5 + speed * 0.5;
    }
    lastAt = at;
    lastX = x;
    pointer = { x, y };
    if (hushed) {
      hushed = false;
      resolve(hit(event));
    } else if (target && !on) resolve(target); // there was no room where the pointer came in, or it went: now, perhaps
    else if (target && (!target.isConnected || isOff(target))) resolve(hit(event)); // taken away, or switched off by something around it
    if (on) {
      lead(true);
      draw(); // in the event itself: the real cursor is drawn by the system, and is ahead of any frame
      wake();
    }
  }
  function onLeave(event: PointerEvent): void {
    if (event.pointerType !== "mouse") return;
    inside = false;
    close(false);
    if (!on) root.removeAttribute(LIVE);
  }
  function onDown(event: PointerEvent): void {
    if (!isMouse(event) || event.button !== 0 || !target || !on) return;
    pressed = true;
    sp.to({ gap: gapPressed }, springs.touch, { gap: 1 });
  }
  function onUp(): void {
    if (!pressed) return;
    pressed = false;
    sp.to({ gap: gapRest }, springs.touch, { gap: 1 });
    // a press often changes what is under the pointer, or its word (Play, then Pause)
    requestAnimationFrame(() => {
      if (!signal.aborted && pointer && attached) resolve(page.elementFromPoint(pointer.x, pointer.y));
    });
  }
  function onKey(event: KeyboardEvent): void {
    if (event.key === "Shift" || event.key === "Control" || event.key === "Alt" || event.key === "Meta") return;
    hushed = true; // the tag belongs to the pointer: the keyboard takes it away until the pointer moves again
    close(false);
  }
  function onScroll(): void {
    if (isScrollQueued || !pointer || (!on && !target)) return;
    isScrollQueued = true;
    requestAnimationFrame(() => {
      isScrollQueued = false;
      if (signal.aborted || !pointer || !attached) return;
      readBox();
      resolve(page.elementFromPoint(pointer.x, pointer.y));
      draw();
    });
  }

  function attach(): void {
    if (attached) return;
    attached = new AbortController();
    const own = AbortSignal.any([attached.signal, signal]);
    const listen = { signal: own, passive: true };
    root.addEventListener("pointerover", onOver, listen);
    root.addEventListener("pointermove", onMove, listen);
    root.addEventListener("pointerleave", onLeave, listen);
    root.addEventListener("pointerdown", onDown, listen);
    view.addEventListener("pointerup", onUp, listen);
    view.addEventListener("pointercancel", onUp, listen);
    view.addEventListener("keydown", onKey, listen);
    view.addEventListener("blur", () => close(true), listen);
    view.addEventListener("scroll", onScroll, { ...listen, capture: true });
    view.addEventListener("resize", () => void (on && (readBox(), draw())), listen);
  }
  function detach(): void {
    attached?.abort();
    attached = undefined;
    close(true);
    inside = false;
    pointer = undefined;
    hushed = false;
    root.removeAttribute(LIVE);
  }

  // only where the main pointer is a mouse or a trackpad: a phone never gets a listener, and a mouse plugged in later does
  const fine = view.matchMedia(FINE);
  const follows = (): void => (fine.matches ? attach() : detach());
  fine.addEventListener("change", follows, { signal });
  follows();

  signal.addEventListener("abort", () => {
    clearTimeout(leaveTimer);
    clearTimeout(swapTimer);
    watch?.disconnect();
    popClose();
    tag?.remove();
  });

  return {};
});
