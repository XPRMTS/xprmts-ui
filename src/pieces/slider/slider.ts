import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { SEEN_MS, type Point } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { defineSpring } from "../../core/spring.ts";
import { springs } from "../../tokens/motion.ts";
import { longest, sayIn, widestOf } from "./say.ts";

export const defaults = {
  /** Suffix including any leading space, e.g. "%" or " days". */
  unit: "",
  /** Singular suffix for a value of one, e.g. " day". */
  one: "",
  /** Prefix before the value, e.g. "$". */
  before: "",
};

/** How wide the handle is, in px. It is always as tall as the bar. The first is also in the stylesheet, for a page at rest. */
const SIZES = { rest: 7, near: 9, held: 13 } as const;
/** With the number in it: at least this, and this much beside the number, both sides together. */
const CARRIES = 48;
const BESIDE = 20;
/** A bar narrower than this keeps its room for the way. */
const ROOMY = 160;
/** After a key the blue stays, and Escape goes back, until nobody has pressed one for this long. */
const PAUSE_MS = 900;
/** Movement below this threshold counts as a tap. */
const SLACK = 3;
/** A finger that went up or down further than this did not tap. */
const TAP = 15;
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
  /** Where it went down on the screen. */
  readonly from: Point;
  /** When it went down, and for a finger when it began to count. */
  since: number;
  /** The value it began with. If the browser scrolls with this finger after all, that comes back. */
  readonly began: number;
  /** From the middle of the handle to the hand, where it took hold of it. */
  readonly off: number;
  /** It has moved the handle, or is about to. Until then it only rests on it. */
  isMoving: boolean;
  /** How wide the handle is in this hand. */
  readonly wide: number;
  wasFar: boolean;
}

/**
 * One bar with one handle. From where someone takes hold to where the hand is, the bar is blue, and once they let go the blue
 * closes after the handle. In the hand the handle carries the number, and beside the name stands how far it has gone. The value,
 * its limits, its steps and the keys are those of the browser's own range input.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const find = <Part extends HTMLElement = HTMLElement>(name: string): Part => root.querySelector<Part>(`.xpui-slider__${name}`)!;
  const input = find<HTMLInputElement>("input");
  const [bar, drawing, now, widest, number] = ["bar", "drawing", "now", "widest", "number"].map((part) => find(part)) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  const view = root.ownerDocument.defaultView!;

  let value = Number(input.value);
  /** What the number says: the value under the handle as it is drawn, so neither runs ahead of the other. */
  let shown = value;
  /** Where it stood before someone began to move it: the blue begins there, and Escape goes back to it. */
  let before = value;
  /** What the page knows: the last value that a `change` told, or that came from the page itself. */
  let told = value;
  let press: Press | undefined;
  let isNear = false;
  let isHeld = false;
  /** A key or a script has moved it just now. */
  let pause: ReturnType<typeof setTimeout> | undefined;
  let landing: ReturnType<typeof setTimeout> | undefined; // let go already, and still seen held
  let isOurs = false;
  let say = sayIn(options, input, root.ownerDocument.documentElement.lang);

  const min = (): number => Number(input.min || 0);
  const max = (): number => Number(input.max || 100);
  const shareOf = (its: number): number => (max() > min() ? Math.min(1, Math.max(0, (its - min()) / (max() - min()))) : 0);

  /** The value at a place on the bar, on its step. Where the handle comes to rest that is the input's own. */
  function valueAt(share: number): number {
    if (share === shareOf(value)) return value;
    const way = share * (max() - min());
    const step = Number(input.step || 1);
    return Number((min() + (step > 0 ? Math.round(way / step) * step : way)).toFixed(6));
  }

  const at = shareOf(value);
  const shape = createSprings({ root, motion, signal }, { at, wide: SIZES.rest, wake: at, tail: at, loose: at }, ({ at, wide, wake, tail, loose }) => {
    drawing.style.setProperty("--xpui-slider-at", String(at));
    const seen = Math.min(1, Math.max(0, (wide / CARRIES - 0.7) / 0.3));
    for (const [part, size, rest] of [["wide", wide, SIZES.rest], ["lag", at - wake, 0], ["tail", tail, at], ["loose", tail - loose, 0], ["seen", seen, 0]] as const) {
      if (size !== rest) drawing.style.setProperty(`--xpui-slider-${part}`, String(size));
      else drawing.style.removeProperty(`--xpui-slider-${part}`);
    }
    drawing.toggleAttribute("data-xpui-less", tail > at);
    const its = valueAt(at);
    if (its === shown) return;
    shown = its;
    write();
  });

  /** One number at a time: while the hand carries the value, the place beside the name says how far it has gone. */
  function write(): void {
    const isCarried = isHeld && press !== undefined && press.wide > SIZES.held;
    number.textContent = say.short(shown);
    now.toggleAttribute("data-xpui-away", isCarried && shown === before);
    if (!isCarried) now.textContent = say.full(shown);
    else if (shown !== before || now.textContent !== say.full(before)) now.textContent = say.change(shown - before); // what eases away unmoved keeps its words
    const words = say.full(value);
    if ((options.unit || options.before) && input.getAttribute("aria-valuetext") !== words) input.setAttribute("aria-valuetext", words);
  }

  /** How wide the handle will be in this hand: with room for the longest number, so it keeps its width while that runs. A finger would cover it. */
  function widthFor(pointerType: string, barWidth: number): number {
    if (pointerType === "touch" || barWidth < ROOMY || root.getAttribute("data-xpui-size") === "slim") return SIZES.held;
    number.textContent = longest(say.short, min(), max());
    const its = Math.max(CARRIES, number.offsetWidth + BESIDE);
    number.textContent = say.short(shown);
    return Math.min(its, barWidth / 2);
  }

  /** Sends every part to where it belongs now. */
  function settle(): void {
    const isUnderWay = isHeld || pause !== undefined;
    const here = shareOf(value);
    const tail = isUnderWay ? shareOf(before) : here;
    const px = bar.offsetWidth; // of a share of the bar: each one runs until less than half a pixel is left
    shape.to({ at: here }, springs.track, { at: px });
    shape.to({ wake: here }, springs.follow, { wake: px }); // it comes after, so between the two is how fast it goes
    shape.to({ tail }, springs.settle, { tail: px });
    shape.to({ loose: tail }, springs.glide, { loose: px }); // the same for the end that closes
    shape.to({ wide: isHeld ? (press?.wide ?? shape.now.wide) : SIZES[isUnderWay || isNear ? "near" : "rest"] }, widening, { wide: 1 });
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
    pause = landing = undefined;
    isHeld = false;
    before = value;
    write();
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
    // The label expands under the pointer. Its width must not shorten the track.
    // Release any grab offset near the ends so both limits are inside the bar.
    const way = Math.max(1, width);
    const grip = Math.max(0, 1 - Math.abs(x - its.x) / Math.max(1, Math.min(its.x, width - its.x, 48)));
    const share = Math.min(1, Math.max(0, (x - its.off * grip) / way));
    const distance = Math.abs(share - shareOf(before)) * way;
    const isCaught = its.wasFar && distance < HOLDS && Math.min(share, 1 - share) * way > HOLDS * 2;
    its.wasFar ||= distance > FAR;
    put(isCaught ? before : min() + share * (max() - min())); // whoever hears of it may take the slider away
    if (!signal.aborted) settle();
  }

  /** A finger only when it lifts: until then it may be about to scroll, and that leaves the keyboard to the field where someone types. */
  const takeFocus = (): void => input.focus({ preventScroll: true, focusVisible: false } as FocusOptions);

  function hold(event: PointerEvent): void {
    if (!press || isHeld) return;
    press.since = event.timeStamp;
    isHeld = true;
    write();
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
    const wide = widthFor(event.pointerType, width);
    press = { wide, id: event.pointerId, began: value, x, from: { clientX: event.clientX, clientY: event.clientY }, since: event.timeStamp, off: isOn ? x - share * width : 0, isMoving: false, wasFar: false };
    bar.setPointerCapture(event.pointerId);
    if (isFinger) return; // it may be about to scroll: it counts once it goes sideways, or lifts
    hold(event);
    if (!isOn) follow(event);
  }, { signal });

  bar.addEventListener("pointermove", (event) => {
    if (event.pointerId !== press?.id) return;
    if (event.buttons === 0) return letGo(event, true); // it came up where nobody could say so
    if (!press.isMoving && event.pointerType === "touch" && Math.abs(along(event).x - press.x) <= SLACK) return;
    if (!isHeld && Math.abs(event.clientX - press.from.clientX) <= Math.abs(event.clientY - press.from.clientY)) return; // more up or down
    hold(event);
    follow(event);
  }, { signal });

  function letGo(event: PointerEvent, isUp: boolean): void {
    const its = press;
    if (event.pointerId !== its?.id) return;
    const isDone = isUp && (isHeld || Math.abs(event.clientY - its.from.clientY) <= TAP);
    if (isDone && !its.isMoving) {
      // A tap beside the handle can make a smaller change than a drag.
      if (!isHeld) hold(event);
      const { x, width } = along(event);
      put(min() + Math.min(1, Math.max(0, x / Math.max(1, width))) * (max() - min()));
      if (!signal.aborted) settle();
    }
    press = undefined;
    if (isDone && event.pointerType === "touch") takeFocus();
    if (!isDone && isHeld) put(its.began); // the browser took it out of the hand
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
    shown = valueAt(shape.now.at);
    say = sayIn(options, input, root.ownerDocument.documentElement.lang);
    widest.textContent = widestOf(say, min(), max());
    write();
    if (press && !input.matches(":disabled")) {
      settle();
      return;
    }
    press = undefined;
    told = value;
    if (input.matches(":disabled")) isNear = false;
    end();
    const here = shareOf(value);
    shape.set({ at: here, wake: here, tail: here, loose: here });
  }
  onReset(root, signal, () => [input], refresh);
  onReturn(root, signal, refresh);
  refresh();

  signal.addEventListener("abort", () => {
    for (const timer of [pause, landing]) clearTimeout(timer);
    for (const name of ["wide", "lag", "tail", "loose", "seen"]) drawing.style.removeProperty(`--xpui-slider-${name}`);
    drawing.style.setProperty("--xpui-slider-at", String(shareOf(value)));
    isHeld = false;
    shown = value;
    write();
    root.removeAttribute("data-xpui-held");
    drawing.removeAttribute("data-xpui-less");
    if (options.unit || options.before) input.removeAttribute("aria-valuetext"); // nobody changes it any more
  });

  return {
    /** Moves it there, and what changes is blue for a moment, as after a key. It sends no event: you know already. */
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
