import { putBack } from "../../behaviours/attributes.ts";
import type { Reason } from "../../behaviours/dismiss.ts";
import type { Align, Side } from "../../behaviours/floating.ts";
import { createLight, type Light } from "../../behaviours/light.ts";
import { createOpener } from "../../behaviours/opener.ts";
import { pointIn } from "../../behaviours/point.ts";
import { FINGER_MS, type Point } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";

export const defaults = { side: "below", align: "start" };

/** Events dispatched on the root element. */
export const events = { toggle: "xpui-menu-toggle", choose: "xpui-menu-choose" } as const;

/** Why it closed: what a layer says, its own button, a choice, or a script. */
export type Closed = Reason | "opener" | "chosen" | "call";

/** The greatest height of the menu. Past it, it scrolls. */
const HIGHEST = 480;
/** A finger that rests this long on the button opens the menu, and can slide to a choice. */
const HOLD_MS = 160;
/** A press that moves further than this many px slides. */
const SLOP = 6;
/** How far beside the menu a finger may be that slides along it. */
const BESIDE = 28;
/** Letters typed this close together are one word. */
const WORD_MS = 600;

const ITEM = ".xpui-menu__item";
const MODIFIERS = ["Control", "Alt", "Shift", "Meta"] as const;

/** Whether a press is the key that a choice names in `aria-keyshortcuts`: "F2", "Control+D", or several of them. */
function isKeyOf(item: Element, event: KeyboardEvent): boolean {
  return (item.getAttribute("aria-keyshortcuts") ?? "").split(" ").some((keys) => {
    const parts = keys.split("+");
    const key = parts.pop()!.toLowerCase();
    return key !== "" && key === event.key.toLowerCase() && MODIFIERS.every((name) => event[`${name === "Control" ? "ctrl" : (name.toLowerCase() as "alt")}Key`] === parts.includes(name));
  });
}

/**
 * Several choices in one panel, and the button that opens it. Press, slide and let go picks one in one movement;
 * a press that only opens leaves it open. It opens over the page, or stands open in a place of its own: then it takes no focus
 * until someone uses it.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const opener = root.querySelector<HTMLElement>(".xpui-menu__opener")!;
  const panel = root.querySelector<HTMLElement>(".xpui-menu__panel")!;
  const list = root.querySelector<HTMLElement>(".xpui-menu__list")!;
  const page = root.ownerDocument;

  let near: HTMLElement | undefined; // the choice that a pointer or the keyboard is on
  let press: { readonly pointer: number; readonly from: { x: number; y: number }; slides: boolean } | undefined;
  let opened = false; // by the press that is still under way: its click must not close it again
  let hold: ReturnType<typeof setTimeout> | undefined;
  let finger: ReturnType<typeof setTimeout> | undefined; // until a choice under a finger lights
  let typed = "";
  let word: ReturnType<typeof setTimeout> | undefined;

  const items = (): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(ITEM)];
  const isOff = (item: Element): boolean => item.getAttribute("aria-disabled") === "true";

  const tell = (type: string, detail: object): void => void root.dispatchEvent(new CustomEvent(type, { bubbles: true, detail }));

  /**
   * Lights a choice. The focus goes with it once the menu is in use, and to the menu itself when the pointer leaves. Not while a
   * press slides: the button takes the focus as it goes down, without a ring, and that way none comes into the menu either.
   */
  function point(item: HTMLElement | undefined, scrolls = false): void {
    if (item !== near) {
      near?.removeAttribute("data-xpui-near");
      near = item;
      item?.setAttribute("data-xpui-near", "");
    }
    if (opens.isLayer && !press) (item ?? panel).focus({ preventScroll: !scrolls, ...(!item && { focusVisible: false }) }); // only a pointer leads to the menu itself
  }

  /** With a first choice it was the keyboard: then it stands at once, and is all there to be scrolled to that choice. */
  function open(first?: HTMLElement): void {
    for (const item of items()) item.removeAttribute("data-xpui-chosen");
    opens.open({ atOnce: first !== undefined });
    point(first, true);
  }

  const lights = new WeakMap<HTMLElement, Light>();
  function lightOf(item: HTMLElement): Light {
    const light = lights.get(item) ?? createLight([{ layer: item.querySelector<HTMLElement>(".xpui-menu__row")!, on: "accent" }], signal);
    lights.set(item, light);
    return light;
  }

  /** The choice under a point, and a little beside it. */
  function itemAt(at: Point): HTMLElement | undefined {
    const { x, y, width, height } = pointIn(list, at);
    if (x < -BESIDE || x > width + BESIDE || y < -SLOP || y > height + SLOP) return undefined;
    // at the line between two, each has half of the room
    return items().find((item, i, all) => i === all.length - 1 || 2 * (y + list.scrollTop) < item.offsetTop + item.offsetHeight + all[i + 1]!.offsetTop);
  }

  // press, slide, let go. A mouse opens it as it goes down; a finger may be about to scroll the page, so it has to rest first
  opener.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    opened = false;
    press = { pointer: event.pointerId, from: pointIn(opener, event), slides: false };
    if (opens.isOpen) return;
    const start = (): void => {
      if (!press || opens.isOpen || signal.aborted) return;
      opened = true;
      open();
    };
    if (event.pointerType === "touch") hold = setTimeout(start, HOLD_MS);
    else start();
  }, { signal });
  // a finger that has opened it slides, and does not scroll the page
  opener.addEventListener("touchmove", (event) => press && opens.isOpen && event.cancelable && event.preventDefault(), { signal, passive: false });

  page.addEventListener("pointermove", (event) => {
    if (event.pointerId !== press?.pointer || !opens.isOpen) return;
    const { x, y } = pointIn(opener, event);
    if (!press.slides && Math.hypot(x - press.from.x, y - press.from.y) <= SLOP) return;
    press.slides = true;
    point(itemAt(event));
  }, { signal });
  page.addEventListener("pointerup", (event) => {
    if (event.pointerId !== press?.pointer) return;
    clearTimeout(hold);
    const { slides } = press;
    press = undefined;
    if (!slides || !opens.isOpen) return;
    const item = itemAt(event);
    if (item && !isOff(item)) {
      lightOf(item).hold(event);
      item.click();
    } else if (!item && !event.composedPath().includes(opener)) opens.close("outside");
  }, { signal });
  page.addEventListener("pointercancel", (event) => {
    if (event.pointerId !== press?.pointer) return;
    clearTimeout(hold);
    press = undefined;
  }, { signal });

  opener.addEventListener("click", ({ detail }) => {
    const byKey = detail === 0;
    const isSame = opened && !byKey;
    opened = false;
    if (isSame) {
      return point(near); // the press is over, so the focus goes in
    }
    if (!opens.isOpen) open(byKey ? items()[0] : undefined);
    else if (byKey && !opens.isLayer) goIn(items()[0]);
    else opens.close("opener");
  }, { signal });

  /** It stands open already: the keyboard goes in. */
  function goIn(item: HTMLElement | undefined): void {
    opens.enter();
    point(item, true);
  }

  panel.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || press) return;
    point(itemAt(event));
  }, { signal });
  panel.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "touch" && !press) point(undefined);
  }, { signal });
  panel.addEventListener("pointerdown", (event) => {
    const item = (event.target as Element).closest<HTMLElement>(ITEM);
    if (!item || isOff(item) || event.button !== 0) return;
    const light = (): void => {
      point(item);
      lightOf(item).hold(event);
    };
    // a finger may be about to scroll: then nothing lights, and nothing stays lit
    const isFinger = event.pointerType === "touch";
    if (isFinger) finger = setTimeout(light, FINGER_MS);
    else light();
    const stop = new AbortController();
    const letGo = ({ type }: Event): void => {
      stop.abort();
      clearTimeout(finger);
      lights.get(item)?.leave();
      if (isFinger && type === "pointercancel") point(undefined);
    };
    for (const type of ["pointerup", "pointercancel"]) page.addEventListener(type, letGo, { signal: AbortSignal.any([stop.signal, signal]), capture: true });
  }, { signal });

  // before anyone else hears the click: the menu is closed, and the focus back, when the page does what was chosen. A link that
  // the page keeps from leaving was chosen all the same
  panel.addEventListener("click", (event) => {
    const item = (event.target as Element).closest<HTMLElement>(ITEM);
    if (!item) return;
    if (isOff(item)) {
      event.preventDefault();
      return event.stopImmediatePropagation();
    }
    if (item.matches("[href]") && (event.ctrlKey || event.metaKey || event.shiftKey)) return;
    if (!opens.isOpen) return;
    item.setAttribute("data-xpui-chosen", "");
    opens.close("chosen");
    lightOf(item).leave();
    tell(events.choose, { value: item.getAttribute("data-xpui-value") });
  }, { signal, capture: true });

  root.addEventListener("keydown", (event) => {
    const { key } = event;
    // Enter that is held down would go on pressing whatever has the focus next
    if (key === "Enter" && event.repeat) event.preventDefault();
    if (event.defaultPrevented || event.isComposing || !key) return; // a browser that fills in a field sends one without a key
    const all = items();

    const asked = all.find((item) => !isOff(item) && isKeyOf(item, event));
    if (asked && !event.repeat) {
      event.preventDefault();
      if (opens.isOpen) asked.click();
      else tell(events.choose, { value: asked.getAttribute("data-xpui-value") });
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const at = near && opens.isLayer ? all.indexOf(near) : -1;
    const ways: Readonly<Record<string, number>> = { ArrowDown: at + 1, ArrowUp: at < 0 ? -1 : at - 1, ...(opens.isLayer && { Home: 0, End: -1 }) };
    const to = ways[key];
    if (to !== undefined) {
      event.preventDefault();
      const item = all.at(to % all.length);
      if (!opens.isOpen) open(item);
      else if (opens.isLayer) point(item, true);
      else goIn(item);
    } else if (!opens.isLayer) return;
    else if (key === "Tab") opens.close("left"); // the focus is on the button again, and goes on from there
    else if (key === " " && typed === "") {
      event.preventDefault(); // a link does not take it, and a button would only when it comes up
      if (near && !event.repeat) near.click();
    } else if (key.length === 1) type(key.toLowerCase(), all, at);
  }, { signal });

  /** Goes to the next choice that begins so. The same letter again goes on to the one after it. */
  function type(letter: string, all: readonly HTMLElement[], at: number): void {
    clearTimeout(word);
    word = setTimeout(() => (typed = ""), WORD_MS);
    typed += letter;
    const isOne = [...typed].every((one) => one === letter);
    const begins = isOne ? letter : typed;
    const after = [...all.slice(at + 1), ...all.slice(0, at + 1)];
    const inOrder = isOne || at < 0 ? after : [all[at]!, ...after];
    const item = inOrder.find((one) => one.querySelector(".xpui-menu__label")?.textContent?.trim().toLowerCase().startsWith(begins));
    if (item) point(item, true);
  }

  mountButtons(root, signal);
  putBack(signal, items().map((item) => [item, "tabindex"]));
  for (const item of items()) item.tabIndex = -1; // the arrow keys go through them, and Tab goes past

  const opens = createOpener<Closed>({ root, opener, panel, motion, signal }, {
    floating: { side: options.side as Side, align: options.align as Align, width: "least-opener", height: HIGHEST },
    layer: { focus: "opener" }, // it goes in by `point`
    coming: springs.touch,
    going: springs.track,
    closing() {
      clearTimeout(hold);
      clearTimeout(finger);
      press = undefined;
      point(undefined);
    },
    ended() {
      for (const item of items()) item.removeAttribute("data-xpui-chosen");
    },
    told: (open, reason) => tell(events.toggle, { open, reason }),
  });

  panel.addEventListener("focusin", (event) => point((event.target as Element).closest<HTMLElement>(ITEM) ?? undefined), { signal });

  signal.addEventListener("abort", () => {
    clearTimeout(hold);
    clearTimeout(finger);
    clearTimeout(word);
    for (const item of items()) for (const name of ["data-xpui-near", "data-xpui-chosen"]) item.removeAttribute(name);
  });

  return {
    get isOpen() {
      return opens.isOpen;
    },
    /** As a press on its button does. One that stands open on the page unfolds in its place, and leaves the focus where it is. */
    open: (): void => opens.unfold(),
    close: (): void => opens.close("call"),
    /** Lights the choice with that value, as a pointer does, and chooses nothing. Without one, none. */
    point(value?: string): void {
      if (opens.isOpen && !signal.aborted) point(items().find((item) => item.getAttribute("data-xpui-value") === value));
    },
  };
});
