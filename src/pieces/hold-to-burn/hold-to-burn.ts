import { createHold, type Press } from "../../behaviours/hold.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { SEEN_MS } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { defineSpring } from "../../core/spring.ts";
import { springs } from "../../tokens/motion.ts";
import { createBite, type Bite } from "./bite.ts";

const NAME = "xpui-hold-to-burn";
/** On the root. Each says in `detail.progress` how much is gone, 0 to 1. */
export const START = `${NAME}-start`;
export const PROGRESS = `${NAME}-progress`;
/** It was let go, stopped or taken away, and closes again. */
export const HEAL = `${NAME}-heal`;
/** It is gone. This is the moment to delete the thing, and never before. */
export const DONE = `${NAME}-done`;
/** Someone pressed "Put it back". */
export const BACK = `${NAME}-back`;

export interface HoldToBurnOptions {
  /** How long to hold. A safety measure: it doesn't follow the page's speed, and is never under half a second. */
  holdMs: number;
  /** How uneven the burnt edge is. */
  roughness: number;
  /** A short buzz on a phone when it is gone. */
  vibration: boolean;
}

export const defaults: HoldToBurnOptions = { holdMs: 1500, roughness: 1, vibration: true };

const LEAST_HOLD_MS = 500;
/** A number from code can be anything: what is no finite number is the default, so a bad time never deletes at the first frame. */
const numberOr = (value: unknown, fallback: number): number => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
/** Under a finger nothing shows for this long: it may be about to scroll. */
const QUIET_MS = 120;
/** Two presses closer than this are one: a double click deletes nothing. */
const APART_MS = 400;
const ARMED_MS = 5000;
const TOLD_MS = 2400;
/** Let go before this it was a tap, and the button says how it works. */
const TAP_MS = 350;
const ANSWER = defineSpring(576, 1);
/** So far it is open the moment it is pressed. */
const FIRST = 7;
/** How wide both get, in pixels, so that neither ends before it is out of sight. */
const WIDE = { lit: 8, first: FIRST };

type State = "rest" | "held" | "tap" | "stopped" | "armed" | "run" | "gone";

/**
 * Hold the button and the card burns away around your finger. How far it has come is how much of the hold is done. Let go and it
 * closes. One press alone never deletes anything, whatever it is made with.
 */
export const mount = createMount(defaults, (context) => {
  const { root, options, motion, signal } = context;
  const page = root.ownerDocument;
  const find = (part: string): HTMLElement => root.querySelector<HTMLElement>(`.${NAME}__${part}`)!;
  const [stage, paper, front, char, under, button, skip, said] = ["stage", "paper", "front", "char", "under", "hold", "skip", "said"].map(find) as [
    HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement,
  ];
  const back = root.querySelector<HTMLButtonElement>(`.${NAME}__back`); // left out where there is no way back

  let state: State = "rest";
  let share = 0;
  let since = 0;
  let pressedAt = 0; // the last press of the way without holding
  let later: ReturnType<typeof setTimeout> | undefined;
  let closing: ReturnType<typeof setTimeout> | undefined;
  let bite: Bite | undefined;
  let at = 0;
  let sheet = "";

  const tell = (what: string): void => void root.dispatchEvent(new CustomEvent(what, { bubbles: true, detail: { progress: share } }));
  const wordIn = (where: HTMLElement): string => where.querySelector(`[data-xpui-when~="${state}"]`)?.textContent ?? "";

  function enter(next: State): void {
    clearTimeout(later);
    state = next;
    root.setAttribute("data-xpui-state", next);
    button.inert = next === "gone";
    skip.inert = next === "held" || next === "gone";
    if (back) back.inert = next !== "gone";
    const ms = { tap: TOLD_MS, stopped: TOLD_MS, armed: ARMED_MS }[next as string];
    if (ms) later = setTimeout(rest, ms);
  }
  function rest(): void {
    enter("rest");
    said.textContent = "";
  }

  // ---- the burn

  const ember = createSprings(context, { lit: 0, first: 0, restore: 0 }, draw);

  function draw(): void {
    const { lit, first, restore } = ember.now;
    const visible = share + (1 - share) * restore;
    button.style.setProperty("--xpui-hold-to-burn-share", String(share));
    stage.style.setProperty("--xpui-hold-to-burn-heat", String(visible * (1 - visible) * 4));
    const isWhole = visible === 0 && first < 0.004;
    const shows = !isWhole && !motion.reduced && state !== "gone" && bite;
    if (motion.reduced && share > 0) paper.style.setProperty("opacity", String(1 - 0.88 * share));
    else paper.style.removeProperty("opacity");
    if (!shows) {
      for (const layer of [paper, front, char]) layer.style.removeProperty("clip-path");
      stage.removeAttribute("data-xpui-burns");
      return;
    }
    const lines = shows.lines(visible, FIRST * first * (1 - visible), Math.max(lit, Math.min(1, visible * 6)));
    const cut = (path: string): string => `path(evenodd, "${path}")`;
    front.style.setProperty("clip-path", cut(lines.gone + lines.front));
    char.style.setProperty("clip-path", cut(lines.front + lines.char));
    paper.style.setProperty("clip-path", cut(sheet + lines.char));
    stage.setAttribute("data-xpui-burns", "");
  }

  function aim(x: number): void {
    const width = stage.offsetWidth;
    at = Math.min(width, Math.max(0, x));
    const height = button.offsetTop;
    const total = stage.offsetHeight;
    sheet = `M-1 -1H${width + 1}V${total + 1}H-1z`;
    bite = createBite({ width, height, below: total - height, at, roughness: numberOr(options.roughness, defaults.roughness) });
  }
  function catchFire(x: number, how: "held" | "run"): void {
    clearTimeout(closing);
    if (!bite || (share === 0 && ember.now.restore === 0 && ember.now.first === 0)) aim(x);
    since = performance.now();
    enter(how);
    ember.to({ lit: 1, first: 1 }, ANSWER, WIDE);
    tell(START);
  }
  const closeUp = (): void => ember.to({ lit: 0, first: 0 }, springs.share, WIDE);

  // ---- holding

  // how far the hold has come, in the button: one flat colour with one hard edge, no light
  const fill = page.createElement("span");
  fill.className = `${NAME}__fill`;
  fill.ariaHidden = "true";
  button.prepend(fill);
  const hold = createHold(
    context,
    {
      button,
      accepts: (target) => state !== "gone" && button.contains(target),
      holdMs: Math.max(LEAST_HOLD_MS, numberOr(options.holdMs, defaults.holdMs)),
      back: springs.share,
      quietMs: QUIET_MS,
    },
    {
      start(press: Press) {
        if (press.by === "click") return pressWithout();
        said.textContent = "";
        catchFire(press.point?.x ?? stage.offsetWidth / 2, "held");
      },
      charge(now) {
        share = now;
        if (state === "gone" && now === 1) return; // `full` draws that
        draw();
        tell(PROGRESS);
      },
      end(how) {
        const ms = performance.now() - since;
        const before = state;
        // a tap is seen to have done something before it closes
        closing = setTimeout(closeUp, Math.max(0, SEEN_MS - ms));
        if (how === "taken") rest();
        else {
          enter(before === "held" && ms < TAP_MS ? "tap" : "stopped");
          if (before === "run") said.textContent = wordIn(button);
        }
        tell(HEAL);
      },
      full() {
        const hadFocus = root.contains(focused());
        enter("gone");
        ember.set({ lit: 0, first: 0 });
        said.textContent = under.textContent;
        if (hadFocus) (back ?? root).focus({ preventScroll: true });
        const { navigator } = page.defaultView!;
        if (options.vibration && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(8);
        tell(DONE);
      },
    },
  );
  const focused = (): Element | null => (root.getRootNode() as Document).activeElement;
  if (!back) root.tabIndex = -1; // with nothing left to press the focus needs a place

  // ---- without holding: two presses, and the second one burns it

  function pressWithout(): void {
    const now = performance.now();
    const isSecond = state === "armed" && now - pressedAt >= APART_MS;
    pressedAt = now;
    if (isSecond) {
      catchFire(stage.offsetWidth / 2, "run");
      hold.run();
      said.textContent = wordIn(button);
    } else if (state !== "armed") {
      enter("armed");
      said.textContent = wordIn(skip);
    }
  }
  /** As if it was let go: whoever stops it wants to hear that it stopped. */
  function stopRun(): void {
    hold.drain();
    enter("stopped");
    said.textContent = wordIn(button);
  }
  skip.addEventListener("click", () => (state === "run" ? stopRun() : pressWithout()), { signal });
  root.addEventListener("focusout", ({ relatedTarget }) => {
    if (state === "armed" && !root.contains(relatedTarget as Node | null)) rest();
  }, { signal });

  // ---- and back

  function reset(): void {
    const hadFocus = root.contains(focused());
    // Undo returns the same sheet along its own edge. A new hold always starts at zero.
    const restore = state === "gone";
    if (restore && !bite) aim(at);
    hold.drain(restore);
    rest();
    if (restore && !motion.reduced) {
      ember.set({ restore: 1 });
      ember.to({ restore: 0 }, springs.share, { restore: 220 });
    } else draw();
    if (hadFocus && (focused() === back || focused() === root)) button.focus({ preventScroll: true });
  }
  /** "Put it back" takes only a press that began on it, and not the one that has just deleted: by its finger, its repeats or its release. */
  let isFair = false;
  back?.addEventListener("pointerdown", () => void (isFair = true), { signal });
  back?.addEventListener("click", ({ detail }) => {
    const isTheirs = detail === 0 || isFair;
    isFair = false;
    if (!isTheirs || state !== "gone") return;
    reset();
    tell(BACK);
  }, { signal });
  for (const its of [skip, back]) {
    let isDown = false;
    const isPress = ({ key }: KeyboardEvent): boolean => key === "Enter" || key === " ";
    its?.addEventListener("keydown", (event) => {
      if (!isPress(event)) return;
      if (event.repeat) event.preventDefault();
      else isDown = true;
    }, { signal });
    its?.addEventListener("keyup", (event) => {
      if (isPress(event) && !isDown) event.preventDefault();
      isDown = false;
    }, { signal });
    its?.addEventListener("blur", () => void (isDown = false), { signal });
  }

  // a new width or height: what is burnt is worked out again, and at rest there is nothing to do
  const sizes = new ResizeObserver(() => {
    if ((share === 0 && !ember.now.restore) || state === "gone") return void (bite = undefined);
    aim(at);
    draw();
  });
  sizes.observe(stage);
  motion.onChange(draw);
  enter("rest");

  signal.addEventListener("abort", () => {
    clearTimeout(closing);
    sizes.disconnect();
    share = 0;
    rest();
    clearTimeout(later);
    ember.set({ lit: 0, first: 0, restore: 0 });
    stage.style.removeProperty("--xpui-hold-to-burn-heat");
    root.removeAttribute("data-xpui-state");
    button.inert = false;
    fill.remove();
    button.style.removeProperty("--xpui-hold-to-burn-share");
    if (!back) root.removeAttribute("tabindex");
  });

  return {
    /** Burns it by itself, as after the second press. A press or Escape stops it. */
    burn(): void {
      if (state === "run" || state === "held" || state === "gone") return;
      catchFire(stage.offsetWidth / 2, "run");
      hold.run();
    },
    /** Puts it back, from anywhere: after work that went wrong, or to stop it. */
    reset,
  };
});
