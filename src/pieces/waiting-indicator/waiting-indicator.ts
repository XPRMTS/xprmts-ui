import { watchSeen } from "../../behaviours/seen.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

export const defaults = { delayMs: 400, leastMs: 600, usualMs: 5000 };

/** How wide the travelling blade is, as a share of the line. */
const SHORT = 0.3;

type State = "idle" | "pending" | "waiting" | "done" | "failed";

/** A time a person gave, as a number that is at least nothing. */
const ms = (given: number, fallback: number): number => (Number.isFinite(given) && given >= 0 ? given : fallback);

/**
 * For a wait nobody can measure. `start()` when the work begins: it shows itself only if the work lasts longer than `delayMs`,
 * so that what is quick never flickers. It says what it waits for, and a screen reader hears that once. `done()` or `fail()`
 * when the work is over: before it showed, nothing happens at all; after it did, it stays at least `leastMs`, and then the blade
 * lands across the whole line instead of going. Nothing runs while it is out of sight.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const track = root.querySelector<HTMLElement>(".xpui-waiting-indicator__track")!;
  const words = root.querySelector<HTMLElement>(".xpui-waiting-indicator__first");
  const lateWords = root.querySelector<HTMLElement>(".xpui-waiting-indicator__late");
  const said = root.querySelector<HTMLElement>(".xpui-waiting-indicator__said")!;
  const [delay, least, usual] = [ms(options.delayMs, defaults.delayMs), ms(options.leastMs, defaults.leastMs), ms(options.usualMs, defaults.usualMs)];
  const own = words?.textContent ?? "";
  let state: State = "idle";
  let isSeen = true;
  let isLeast = false;
  let later: (() => void) | undefined;
  let goal = 1;
  let isLate = false;
  let timers: ReturnType<typeof setTimeout>[] = [];

  const move = createSprings({ root, motion, signal }, { at: 0, wide: SHORT }, ({ at, wide }) => {
    track.style.setProperty("--xpui-waiting-indicator-at", String(at));
    track.style.setProperty("--xpui-waiting-indicator-wide", String(wide));
    if (state === "waiting" && at === goal) turn(); // it has arrived: it goes back
  });
  move.set({ at: 0, wide: SHORT }); // drawn from the start, so that "at rest" is one look
  /** Each way is one long, soft run. Out of sight it stops where it is, and goes on when seen again. */
  function turn(): void {
    if (state !== "waiting" || !isSeen || motion.reduced) return;
    goal = goal === 1 ? 0 : 1;
    move.to({ at: goal }, springs.glide, { at: Math.max(1, track.offsetWidth * (1 - SHORT)) });
  }

  const set = (next: State): void => {
    state = next;
    root.setAttribute("data-xpui-state", next);
  };
  const clear = (): void => {
    for (const timer of timers) clearTimeout(timer);
    timers = [];
  };
  const later1 = (run: () => void, after: number): void => void timers.push(setTimeout(run, after));
  const say = (text: string): void => {
    if (said.textContent !== text) said.textContent = text;
  };

  function show(): void {
    set("waiting");
    isLeast = false;
    later1(() => {
      isLeast = true;
      const run = later;
      later = undefined;
      run?.();
    }, least);
    if (usual > 0 && lateWords) later1(runLate, usual);
    say(own || "Loading"); // the first time anyone who can't see it hears of it, and only if it lasts
    move.set({ at: 0, wide: SHORT });
    goal = 0;
    turn();
  }
  /** The blade breathes under the news while someone looks, and holds still otherwise. */
  function breathe(): void {
    const on = isLate && state === "waiting" && isSeen && !motion.reduced;
    if (root.hasAttribute("data-xpui-breathes") !== on) on ? root.setAttribute("data-xpui-breathes", "") : root.removeAttribute("data-xpui-breathes");
  }
  /**
   * It has lasted longer than usual: the new words follow the first, and the blade lands exactly under them, from where it is.
   * It stays there: the news is what the eye is sent to, and the first words have not moved.
   */
  function runLate(): void {
    if (state !== "waiting" || !lateWords) return;
    const before = Math.max(1, track.offsetWidth);
    const { at, wide } = move.now;
    const [left, size] = [(at ?? 0) * (1 - (wide ?? SHORT)) * before, (wide ?? SHORT) * before]; // where the blade is, in pixels
    isLate = true;
    root.setAttribute("data-xpui-late", "");
    say(lateWords.textContent ?? "");
    const whole = Math.max(1, track.offsetWidth);
    const target = Math.min(1, lateWords.offsetWidth / whole);
    const stands = target >= 1 ? 0 : Math.min(1, lateWords.offsetLeft / (whole * (1 - target)));
    const from = Math.min(1, size / whole);
    move.set({ at: from >= 1 ? 0 : Math.min(1, left / (whole * (1 - from))), wide: from }); // the line grew; the blade has not moved
    goal = -1; // it stays: it does not turn
    move.to({ at: stands, wide: target }, springs.sheet, { at: whole, wide: whole });
    breathe();
  }
  /** The blade lands across the whole line, and the words say how it went. */
  function land(next: "done" | "failed", text: string | undefined): void {
    set(next);
    isLate = false;
    root.removeAttribute("data-xpui-late");
    breathe();
    if (text !== undefined && words) words.textContent = text;
    say(text ?? (next === "done" ? "Done" : "That did not work"));
    move.to({ at: 0, wide: 1 }, springs.sheet, { at: Math.max(1, track.offsetWidth), wide: Math.max(1, track.offsetWidth) });
  }
  function finish(next: "done" | "failed", text?: string): void {
    if (state === "pending") return void reset(); // it never showed, so there is nothing to land
    if (state !== "waiting") return;
    if (isLeast) land(next, text);
    else later = () => land(next, text);
  }
  function reset(): void {
    clear();
    later = undefined;
    isLeast = false;
    isLate = false;
    root.removeAttribute("data-xpui-late");
    breathe();
    if (words) words.textContent = own;
    say("");
    set("idle");
    move.set({ at: 0, wide: SHORT });
  }

  motion.onChange((reduced) => {
    if (state !== "waiting") return;
    breathe();
    if (isLate) return;
    if (reduced) move.set({ at: 0, wide: SHORT });
    else turn();
  });
  watchSeen(root, signal, (seen) => {
    isSeen = seen;
    breathe();
    if (seen && !isLate) turn();
  });
  signal.addEventListener("abort", () => {
    clear();
    root.removeAttribute("data-xpui-state");
    root.removeAttribute("data-xpui-late");
    root.removeAttribute("data-xpui-breathes");
  });
  set("idle");

  return {
    /** The work begins. It shows itself only if it lasts longer than the delay. */
    start(): void {
      if (state === "pending" || state === "waiting") return;
      reset();
      set("pending");
      later1(show, delay);
    },
    /** The work is over and went well. `words` replaces what it said. */
    done: (text?: string): void => finish("done", text),
    /** The work is over and did not go well. */
    fail: (text?: string): void => finish("failed", text),
    /** As if nothing had been asked. */
    reset,
    get state(): State {
      return state;
    },
  };
});
