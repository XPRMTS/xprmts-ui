import { onReset } from "../../behaviours/form-reset.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings, millisecondsOf } from "../../behaviours/springs.ts";
import { onTouch } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { defineSpring } from "../../core/spring.ts";
import { springs, times } from "../../tokens/motion.ts";

export const defaults = {
  /** Milliseconds after which a change that nobody has answered counts as failed. 0 waits for ever. */
  giveUpMs: 30_000,
};

/** A change that is over sooner never shows that it was under way. */
const PATIENCE_MS = 150;
/** How much wider than at rest the slice gets, in px. The first one is also in the stylesheet, for a page without a script. */
const GROWN = { held: 5, out: 9, in: -5 } as const;
/** From one end to the other, in px: the track without the slice as wide as it is in the hand. */
const ROOM = 56 - 16 - GROWN.held;
/** A hand that moves less than this has pressed. */
const SLACK = 4;

const widening = defineSpring(1156, 1);

/** One change that was asked for. */
interface Change {
  readonly want: boolean;
  /** How it stood, as far as anyone knew. */
  readonly before: boolean;
  /** Not there: the page has said nothing about it, so it is done. */
  answer?: "open" | "done" | "failed";
  hasGivenUp?: true;
}

type Phase = "rest" | "working" | "failed";

/**
 * The slice stands at the end you chose. It breathes while the change is being made, and rests when that is really done.
 * The page says how long that takes with `until`. The input, its click and its events are the browser's own.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const input = root.querySelector<HTMLInputElement>(".xpui-switch__input")!;
  const row = root.querySelector<HTMLElement>(".xpui-switch__row")!;
  const box = root.querySelector<HTMLElement>(".xpui-switch__box")!;
  /** What moves is written here and not on the root: in every frame a browser works out anew only what is inside. */
  const track = root.querySelector<HTMLElement>(".xpui-switch__track")!;
  const said = root.querySelector<HTMLElement>(".xpui-switch__said")!;

  const written = root.getAttribute("data-xpui-state");
  let phase: Phase = written === "working" || written === "failed" ? written : "rest";
  /** The last thing known to be true, whatever has been asked for since. */
  let real = input.checked !== (phase === "working");
  let newest: Change | undefined;
  /** Every change without an answer, oldest first. */
  const open = new Set<Change>();
  /** The first moments of a change: the words are still the old ones. */
  let isLeaving = false;
  let held = false;
  let drag: { readonly x: number; readonly from: number; moved: boolean } | undefined;
  /** The slice was let go past the middle: the click that follows is not a press. */
  let wasDragged = false;
  const timers: Partial<Record<"instant" | "patience" | "limit" | "breath", ReturnType<typeof setTimeout>>> = {};

  const shape = createSprings({ root, motion, signal }, { at: Number(input.checked), grown: 0 }, (now) => {
    // at rest the stylesheet says it all, from `:checked` and the state, whoever has set them
    const isMoving = held || drag?.moved || phase === "working" || now.at !== Number(input.checked) || now.grown !== 0;
    for (const [name, value] of Object.entries(now)) {
      if (isMoving) track.style.setProperty(`--xpui-switch-${name}`, String(value));
      else track.style.removeProperty(`--xpui-switch-${name}`);
    }
  });

  function settle(): void {
    if (!drag?.moved) shape.to({ at: Number(input.checked) }, springs.touch);
    clearTimeout(timers.breath);
    if (phase === "working" && !held && !drag?.moved && !motion.reduced) breathe();
    else shape.to({ grown: held || drag?.moved ? GROWN.held : 0 }, widening);
  }
  function breathe(count = 0): void {
    shape.to({ grown: count % 2 ? GROWN.in : GROWN.out }, springs.share);
    const its = root.ownerDocument.defaultView?.getComputedStyle(root).getPropertyValue("--xpui-time-light") ?? "";
    timers.breath = setTimeout(breathe, millisecondsOf(its) || times.light, count + 1); // as fast as the page wants things
  }
  /** A script or the back button may have turned it since, and nobody tells: a hand begins where it is seen to stand. */
  function align(): void {
    if (phase !== "working" && !isLeaving && Number.isInteger(shape.now.at)) shape.set({ at: Number(input.checked) });
  }

  /** Which of the lines is the one to read, by the name of its class. */
  function lineFor(isOn: boolean): string {
    if (phase === "failed") return "failed";
    return `${phase === "working" ? "turning" : "is"}-${isOn ? "on" : "off"}`;
  }
  /** For a screen reader, where the line under the name changes by itself. A press it hears from the switch. */
  function say(): void {
    said.textContent = root.querySelector(`.xpui-switch__${lineFor(input.checked)}`)?.textContent ?? "";
  }
  function show(next: Phase): void {
    phase = next;
    root.removeAttribute("data-xpui-says");
    if (phase === "rest") root.removeAttribute("data-xpui-state");
    else root.setAttribute("data-xpui-state", phase);
    if (phase === "working") input.setAttribute("aria-busy", "true");
    else input.removeAttribute("aria-busy");
    settle();
  }

  /** It goes to the other end at once. The words change when there is something to say. */
  function begin(before: boolean, wasOn: boolean, isThere: boolean): Change {
    const change: Change = { want: input.checked, before };
    newest = change;
    for (const timer of Object.values(timers)) clearTimeout(timer);
    said.textContent = "";
    if (!root.hasAttribute("data-xpui-says")) root.setAttribute("data-xpui-says", lineFor(wasOn));
    // a script may have turned it since the last time, and at rest nobody tells
    if (!isThere && Number.isInteger(shape.now.at)) shape.set({ at: Number(wasOn) });
    phase = "rest";
    isLeaving = true;
    root.removeAttribute("data-xpui-state");
    input.removeAttribute("aria-busy");
    settle();
    timers.patience = setTimeout(() => {
      isLeaving = false;
      if (change.answer !== "open") return settle();
      show("working");
      say();
    }, PATIENCE_MS);
    return change;
  }

  // "input" comes before "change", and in that the page says whether it takes a while
  input.addEventListener("input", () => {
    const wasOn = !input.checked;
    if (newest?.answer !== "open") real = wasOn;
    const change = begin(real, wasOn, drag !== undefined);
    timers.instant = setTimeout(() => {
      if (change.answer) return;
      real = change.want;
      open.clear();
      root.removeAttribute("data-xpui-says");
    }, 0);
  }, { signal });

  function until(work: PromiseLike<unknown>): void {
    if (signal.aborted) return;
    const isAsked = newest !== undefined && !newest.answer && newest.want === input.checked;
    let change = newest;
    if (!change || !isAsked || !isLeaving) {
      // said late, or about a change that a script has made
      change = isAsked ? begin(newest!.before, input.checked, true) : begin(real, real, false);
    }
    change.answer = "open";
    real = change.before;
    open.add(change);
    if (options.giveUpMs > 0) {
      timers.limit = setTimeout(() => {
        change.hasGivenUp = true;
        judge();
      }, options.giveUpMs);
    }
    void Promise.resolve(work).then(() => answered(change, "done"), () => answered(change, "failed"));
  }

  function answered(change: Change, answer: "done" | "failed"): void {
    if (signal.aborted || !open.has(change)) return;
    change.answer = answer;
    if (answer === "done") {
      real = change.want;
      for (const older of open) {
        if (older === change) break;
        open.delete(older); // overtaken, whatever it still says
      }
    }
    open.delete(change);
    judge();
  }

  /** The newest change counts. The ones before it only tell what is true, for when the newest has failed. */
  function judge(): void {
    if (!newest?.answer || (newest.answer === "open" && !newest.hasGivenUp)) return;
    const hasFailed = newest.answer !== "done";
    // turned on and off again, and turning it off has failed: how it stands now hangs on the first answer
    if (hasFailed && newest.want === real && !newest.hasGivenUp && open.size > 0) return;
    const wasSeen = phase !== "rest";
    clearTimeout(timers.limit);
    if (hasFailed) {
      clearTimeout(timers.patience);
      isLeaving = false;
    }
    input.checked = real;
    show(hasFailed && newest.want !== real ? "failed" : "rest");
    if (wasSeen || phase === "failed") say();
  }

  /** Forgets what is under way. What it still answers reaches nobody. */
  function forget(): void {
    for (const timer of Object.values(timers)) clearTimeout(timer);
    open.clear();
    newest = undefined;
    isLeaving = false;
    said.textContent = "";
  }
  function reset(): void {
    if (signal.aborted) return;
    if (newest?.answer || phase !== "rest") input.checked = real;
    forget();
    show("rest");
  }

  function hold(on: boolean): void {
    if (on && input.matches(":disabled")) return;
    if (on) align();
    held = on;
    root.setAttribute("data-xpui-held", String(on));
    settle();
  }
  const release = (): void => hold(false);
  /** A link in the words is pressed by itself. */
  let isOnLink = false;
  row.addEventListener("pointerdown", ({ target }) => {
    wasDragged = false;
    isOnLink = (target as Element).closest("a, button") !== null;
    align();
  }, { signal, capture: true });
  onTouch(row, signal, { press: () => void (isOnLink || hold(true)), release }, []);
  onTouch(input, signal, { press: () => hold(true), release }, [" "]); // it takes no pointer, only the keys
  // a Space that went down somewhere else and is still held when the focus arrives here: it was never meant for this switch
  let isOurs = false;
  input.addEventListener("keydown", (event) => {
    if (event.key !== " ") return;
    if (!event.repeat) isOurs = true;
    else if (!isOurs) event.preventDefault();
  }, { signal });
  input.addEventListener("blur", () => void (isOurs = false), { signal });

  box.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || input.matches(":disabled")) return;
    drag = { x: pointIn(box, event).x, from: shape.now.at, moved: false };
  }, { signal });
  box.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const isMirrored = box.ownerDocument.defaultView?.getComputedStyle(box).direction === "rtl";
    const way = (pointIn(box, event).x - drag.x) * (isMirrored ? -1 : 1);
    if (!drag.moved) {
      if (Math.abs(way) < SLACK) return;
      drag.moved = true;
      box.setPointerCapture(event.pointerId); // from here on the hand may leave the track
      settle();
    }
    shape.set({ at: Math.min(1, Math.max(0, drag.from + way / ROOM)) });
  }, { signal });
  for (const end of ["pointerup", "pointercancel"] as const) {
    root.ownerDocument.addEventListener(end, () => {
      if (!drag?.moved) return void (drag = undefined);
      const isTurned = end === "pointerup" && shape.now.at > 0.5 !== input.checked;
      drag.moved = false;
      if (isTurned) input.click(); // with its own events, as if it had been pressed
      drag = undefined;
      wasDragged = end === "pointerup";
      settle();
    }, { signal, capture: true });
  }
  row.addEventListener("click", (click) => {
    if (!wasDragged || click.detail === 0) return; // from the keyboard, or a script
    wasDragged = false;
    click.preventDefault();
  }, { signal, capture: true });

  onReset(root, signal, () => [input], () => {
    real = input.checked;
    forget();
    show("rest");
  });
  motion.onChange(settle);

  if (phase === "working") settle();

  signal.addEventListener("abort", () => {
    if (newest) {
      root.removeAttribute("data-xpui-state");
      input.removeAttribute("aria-busy");
    }
    forget();
    root.removeAttribute("data-xpui-says");
    root.removeAttribute("data-xpui-held");
    for (const name of ["at", "grown"]) track.style.removeProperty(`--xpui-switch-${name}`);
  });

  return {
    /**
     * The change just asked for is done when this promise is. Until then it breathes; if the promise
     * fails, it goes back and says so. Call it while you handle the `change`. A newer press makes an older promise count no more.
     */
    until,
    /** As if nothing had been asked: back to how it last really stood, without a word. */
    reset,
  };
});
