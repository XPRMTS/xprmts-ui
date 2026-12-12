import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { FINGER_MS, SEEN_MS } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { defineSpring } from "../../core/spring.ts";
import { springs } from "../../tokens/motion.ts";
import { longest, sayIn } from "./say.ts";

export const defaults = {
  /** Behind the number, with its space if it has one: "%", " days". */
  unit: "",
  /** The same for exactly one: " day". */
  one: "",
  /** In front of the number: "$". */
  before: "",
};

/** The handle, in px: how wide it is, and how far it stands out above and below the bar. The first is also in the stylesheet, for a page at rest. */
const SIZES = {
  normal: { rest: { wide: 7, up: 0 }, near: { wide: 9, up: 0 }, held: { wide: 13, up: 0 } },
  slim: { rest: { wide: 7, up: 0 }, near: { wide: 9, up: 1 }, held: { wide: 12, up: 3 } },
} as const;
/** After a key the handle stays a little wider, and Escape goes back, until nobody has pressed one for this long. */
const PAUSE_MS = 900;
/** A hand that moves less than this has pressed. */
const SLACK = 3;
/** Beside the handle, this near still takes hold of it, and it does not jump. A thumb covers more. */
const REACH = { mouse: 11, touch: 28 } as const;
/** Once the hand was this far away, the place it came from holds it, this much to either side. */
const FAR = 12;
const HOLDS = 7;
const widening = defineSpring(1156, 1);

/** One press, from going down to coming up. */
interface Press {
  readonly id: number;
  readonly x: number;
  /** When it went down, and for a finger when it began to count. */
  since: number;
  /** The value it began with. If the browser scrolls with this finger after all, that comes back. */
  readonly began: number;
  /** From the middle of the handle to the hand, where it took hold of it. */
  readonly off: number;
  /** It has moved the handle, or is about to. Until then it only rests on it. */
  isMoving: boolean;
  wasFar: boolean;
}

/**
 * One bar with one handle, and one number above it. The value, its limits, its steps and the keys are those of the browser's
 * own range input.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const find = <Part extends HTMLElement = HTMLElement>(name: string): Part => root.querySelector<Part>(`.xpui-slider__${name}`)!;
  const input = find<HTMLInputElement>("input");
  const [bar, drawing, now, widest] = ["bar", "drawing", "now", "widest"].map((part) => find(part)) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  const view = root.ownerDocument.defaultView!;

  let value = Number(input.value);
  /** Where it stood before someone began to move it. Escape goes back to it. */
  let before = value;
  /** What the page knows: the last value that a `change` told, or that came from the page itself. */
  let told = value;
  let press: Press | undefined;
  let isNear = false;
  let isHeld = false;
  /** A key or a script has moved it just now. */
  let pause: ReturnType<typeof setTimeout> | undefined;
  let landing: ReturnType<typeof setTimeout> | undefined; // let go already, and still seen held
  let coming: ReturnType<typeof setTimeout> | undefined; // a finger that went down, and may be about to scroll
  let isOurs = false;
  let say = sayIn(options, input, root.ownerDocument.documentElement.lang);

  const min = (): number => Number(input.min || 0);
  const max = (): number => Number(input.max || 100);
  const shareOf = (its: number): number => (max() > min() ? Math.min(1, Math.max(0, (its - min()) / (max() - min()))) : 0);
  const sizes = (): (typeof SIZES)[keyof typeof SIZES] => SIZES[root.getAttribute("data-xpui-size") === "slim" ? "slim" : "normal"];

  const at = shareOf(value);
  const shape = createSprings({ root, motion, signal }, { at, wide: sizes().rest.wide, up: sizes().rest.up }, ({ at, wide, up }) => {
    const { rest } = sizes();
    const isWider = wide !== rest.wide || up !== rest.up;
    drawing.style.setProperty("--xpui-slider-at", String(at));
    for (const [part, size] of Object.entries({ wide, up })) {
      if (isWider) drawing.style.setProperty(`--xpui-slider-${part}`, String(size));
      else drawing.style.removeProperty(`--xpui-slider-${part}`);
    }
  });

  function write(): void {
    now.textContent = say.full(value);
    if (options.unit || options.before) input.setAttribute("aria-valuetext", say.full(value));
  }

  /** Sends every part to where it belongs now. */
  function settle(): void {
    const { rest, near, held } = sizes();
    shape.to({ at: shareOf(value) }, springs.track);
    shape.to(isHeld ? held : pause !== undefined || isNear ? near : rest, widening);
    if (isHeld) root.setAttribute("data-xpui-held", "");
    else root.removeAttribute("data-xpui-held");
  }

  /** From the start of the bar, whichever side that is on, in the bar's own pixels. */
  function along(point: { readonly clientX: number; readonly clientY: number }): { x: number; width: number } {
    const { x, width } = pointIn(bar, point);
    return { x: view.getComputedStyle(bar).direction === "rtl" ? width - x : x, width };
  }

  /** From here on Escape goes back to what is there now. */
  function begin(): void {
    const wasUnderWay = isHeld || pause !== undefined;
    clearTimeout(pause);
    clearTimeout(landing);
    pause = landing = undefined;
    if (wasUnderWay && !isHeld) return; // the hand takes over from the keys
    before = value;
  }
  function end(): void {
    clearTimeout(pause);
    clearTimeout(landing);
    clearTimeout(coming);
    pause = landing = coming = undefined;
    isHeld = false;
    before = value;
    settle();
  }

  function tell(type: "input" | "change"): void {
    if (type === "change") told = value;
    isOurs = true;
    input.dispatchEvent(new view.Event(type, { bubbles: true, composed: type === "input" }));
    isOurs = false;
    catchUp();
  }
  /** Whoever heard of it may have put another value in, such as the most that is allowed just now. */
  function catchUp(): void {
    const its = Number(input.value);
    if (signal.aborted || its === value) return;
    value = its;
    write();
    settle();
  }
  /** The input makes a value of it that it can have. What stands there then is what is shown. */
  function put(wanted: number): void {
    input.value = String(wanted);
    const its = Number(input.value);
    if (its === value) return;
    value = its;
    write();
    tell("input");
  }

  /** The handle goes under the hand. In the hand its middle is the value: what is shown is what you get when you let go. */
  function follow(event: PointerEvent): void {
    const its = press;
    if (!its) return;
    its.isMoving = true;
    const { x, width } = along(event);
    const { wide } = sizes().held;
    const way = Math.max(1, width - wide);
    const share = Math.min(1, Math.max(0, (x - its.off - wide / 2) / way));
    const distance = Math.abs(share - shareOf(before)) * way;
    const isCaught = its.wasFar && distance < HOLDS;
    its.wasFar ||= distance > FAR;
    put(isCaught ? before : min() + share * (max() - min())); // whoever hears of it may take the slider away
    if (!signal.aborted) settle();
  }

  /** A finger only when it lifts: until then it may be about to scroll, and that leaves the keyboard to the field where someone types. */
  const takeFocus = (): void => input.focus({ preventScroll: true, focusVisible: false } as FocusOptions);

  function hold(event: PointerEvent): void {
    clearTimeout(coming);
    coming = undefined;
    if (!press || isHeld) return;
    press.since = event.timeStamp;
    isHeld = true;
    if (event.pointerType !== "touch") takeFocus();
    settle();
  }

  bar.addEventListener("pointerenter", ({ pointerType }) => {
    if (pointerType === "touch" || input.matches(":disabled")) return;
    isNear = true;
    settle();
  }, { signal });
  bar.addEventListener("pointerleave", ({ pointerType }) => {
    if (pointerType === "touch" || !isNear) return;
    isNear = false;
    settle();
  }, { signal });

  bar.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || event.ctrlKey || input.matches(":disabled")) return;
    const isFinger = event.pointerType === "touch";
    if (landing !== undefined) end();
    begin();
    const { x, width } = along(event);
    const share = shareOf(value);
    const middle = share * (width - shape.now.wide) + shape.now.wide / 2;
    const isOn = Math.abs(x - middle) < REACH[isFinger ? "touch" : "mouse"];
    const { wide } = sizes().held;
    press = { id: event.pointerId, began: value, x, since: event.timeStamp, off: isOn ? x - share * (width - wide) - wide / 2 : 0, isMoving: false, wasFar: false };
    bar.setPointerCapture(event.pointerId);
    const go = (): void => {
      hold(event);
      if (!isOn) follow(event);
    };
    if (isFinger) coming = setTimeout(go, FINGER_MS);
    else go();
  }, { signal });

  bar.addEventListener("pointermove", (event) => {
    if (event.pointerId !== press?.id) return;
    if (event.buttons === 0) return letGo(event, true); // it came up where nobody could say so
    if (!press.isMoving && Math.abs(along(event).x - press.x) <= SLACK) return;
    hold(event);
    follow(event);
  }, { signal });

  function letGo(event: PointerEvent, isDone: boolean): void {
    const its = press;
    if (event.pointerId !== its?.id) return;
    if (isDone && !isHeld) {
      // a tap that was over before it counted
      hold(event);
      if (its.off === 0) follow(event);
    }
    press = undefined;
    if (!isDone) put(its.began); // the browser scrolls with this finger
    else if (event.pointerType === "touch") takeFocus();
    if (isDone && !signal.aborted && value !== told) tell("change");
    if (signal.aborted) return;
    const left = SEEN_MS - (event.timeStamp - its.since);
    if (isDone && left > 0) landing = setTimeout(end, left);
    else end();
  }
  bar.addEventListener("pointerup", (event) => letGo(event, true), { signal });
  bar.addEventListener("pointercancel", (event) => letGo(event, false), { signal });
  // a press here would take the focus away from the input, and the label would give it back with its ring
  bar.addEventListener("mousedown", (event) => event.preventDefault(), { signal });
  bar.addEventListener("click", (event) => event.target !== input && event.preventDefault(), { signal });

  // the keys are the browser's, and so is what a screen reader does. After one the handle stays wider until they pause
  input.addEventListener("input", () => {
    if (isOurs) return;
    show(Number(input.value));
    setTimeout(catchUp); // the browser's own event: the page hears of it after us
  }, { signal });
  input.addEventListener("change", () => {
    if (!isOurs) told = Number(input.value);
  }, { signal });
  function show(its: number): void {
    if (its === value) return;
    if (!press) {
      begin();
      pause = setTimeout(end, PAUSE_MS);
    } // a key while the hand holds it moves it there, and the hand goes on
    value = its;
    write();
    settle();
  }
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || (!press && pause === undefined) || event.isComposing) return;
    event.preventDefault(); // it is for the slider, and not for the dialog around it
    press = undefined;
    put(before);
    if (!signal.aborted && value !== told) tell("change"); // each key had told of one
    if (!signal.aborted) end();
  }, { signal });

  /** Reads the input again and stands there at once. A hand that holds the handle keeps it. */
  function refresh(): void {
    if (signal.aborted) return;
    value = Number(input.value);
    say = sayIn(options, input, root.ownerDocument.documentElement.lang);
    widest.textContent = longest(say.full, min(), max());
    write();
    if (press && !input.matches(":disabled")) {
      settle();
      return;
    }
    press = undefined;
    told = value;
    if (input.matches(":disabled")) isNear = false;
    end();
    shape.set({ at: shareOf(value) });
  }
  onReset(root, signal, () => [input], refresh);
  onReturn(root, signal, refresh);
  refresh();

  signal.addEventListener("abort", () => {
    for (const timer of [pause, landing, coming]) clearTimeout(timer);
    for (const name of ["wide", "up"]) drawing.style.removeProperty(`--xpui-slider-${name}`);
    drawing.style.setProperty("--xpui-slider-at", String(shareOf(value)));
    root.removeAttribute("data-xpui-held");
    if (options.unit || options.before) input.removeAttribute("aria-valuetext"); // nobody changes it any more
  });

  return {
    /** Moves it there. It sends no event: you know already. */
    to(wanted: number): void {
      if (signal.aborted || press || !Number.isFinite(wanted)) return;
      input.value = String(wanted);
      told = Number(input.value);
      show(told);
    },
    /** After a script has changed the value, `min`, `max`, `step` or `disabled` of the input: it stands there at once. */
    refresh,
  };
});
