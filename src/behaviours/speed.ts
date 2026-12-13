import { watchMotion, type Motion } from "../core/runtime/motion.ts";

/** What a heavy effect may run, from the plainest to the fullest it was drawn for. The first is `full`. */
export const LEVELS = ["full", "light", "lean", "still"] as const;
export type Level = (typeof LEVELS)[number];

/** Why it is that level: the device's own hints, late frames, the page's pin, less motion, or Save-Data. */
export type Why = "start" | "frames" | "pinned" | "motion" | "data";

/** On the html element or any element around a piece: `full`, `light`, `lean` or `still` pins that level for what is inside, and `auto` leaves it to the guard. */
export const SPEED_ATTRIBUTE = "data-xpui-speed";

export interface Speed {
  /** What this piece may run now. Worked out again on each event that can change it, never once a frame. */
  readonly level: Level;
  readonly why: Why;
  /** Runs each time the level changes, while the piece is mounted. */
  onChange(listener: (level: Level, why: Why) => void): void;
  /**
   * Heavy work runs from now on: the guard times frames while any run is open, and not otherwise. Call the answer when the work
   * rests, pauses or is out of sight. Where the level is set by the visitor or by the page, nothing is timed.
   */
  run(): () => void;
}

/** A frame is judged against 60 a second at the most, so that a screen drawing 120 a second at 60 is not slow. */
const BUDGET = 1000 / 60;
/** A frame that took this many budgets is late. */
const LATE = 1.4;
/** The last 30 frames are what is judged, and a third of them late takes one step down. One spike is one frame. */
const WINDOW = 30;
const DOWN = 10;
/** A look that got fewer than 30 frames (a screen under 15 a second) is judged at its end: at least 3 late, and a third of what it saw. */
const SLOW_LATE = 3;
/** Frames are timed in looks: 2 seconds at a time, then 10 seconds of nothing, for as long as a run is open. */
const LOOK = 2000;
const REST = 10000;
/** After a step the new level's own frames are what is judged: a look again in 1 second. */
const SETTLE = 1000;
/**
 * One step up only after three good looks in a row, and never sooner than 20 seconds after the last change. The time is its own
 * rule: a look also begins when a run opens or a tab is back, without the rest between looks, so three looks can come in seconds.
 */
const GOOD_LOOKS = 3;
const UP_AFTER = 20000;
/** A good look: at most 2 of the last 30 frames late, and the frame's own work under 40 % of its budget, so the level above has room. */
const GOOD_LATE = 2;
const GOOD_WORK = 0.4;
/** A level that has to be left within 20 seconds of stepping up to it is not tried again on this page. */
const TRY_AGAIN = 20000;
/** The screen's own rate is learned from the first 12 frames of a look, if they are quiet: their work is under 40 % of the gap. */
const LEARN = 12;
const QUIET = 0.4;
const SNAP = 0.1;
/** The rates a screen has. Anything between them says nothing about the screen: it is a device that is slow. */
const RATES = [30, 60, 90, 120, 144] as const;

type Step = number;
/** The index in `LEVELS`: 0 is `full`. */
const STILL: Step = LEVELS.length - 1;

interface Handle {
  recheck(): void;
}

interface Guard {
  /** The fullest step the frames allow now, and why: where the device started, or what the frames said. */
  readonly now: { step: Step; why: "start" | "frames" };
  readonly handles: Set<Handle>;
  open(): void;
  close(): void;
}

type Page = Window & typeof globalThis;
const guards = new WeakMap<Window, Guard>();

const median = (list: readonly number[]): number => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;

/**
 * The page's one guard. It starts from two coarse hints, each collapsed into one bit at once and forgotten: a screen meant for
 * fingers, and few cores or little memory. Nothing else about the device is read, and nothing is stored.
 */
function guardOf(win: Page, doc: Document): Guard {
  const known = guards.get(win);
  if (known) return known;
  const fingers = win.matchMedia("(hover: none) and (pointer: coarse)").matches;
  const { hardwareConcurrency, deviceMemory } = win.navigator as Navigator & { deviceMemory?: number };
  const few = (hardwareConcurrency || 8) <= 4 || (deviceMemory || 8) <= 4;
  const start: Step = (fingers ? 1 : 0) + (few ? 1 : 0);

  const guard: Guard = { now: { step: start, why: "start" }, handles: new Set(), open, close };
  /** Frames never take it above where the device started: the shop learned on phones that script frames look fine while the compositor pays. */
  let best: Step = start;
  let runs = 0;
  let raf = 0;
  let timer = 0;
  let channel: MessageChannel | undefined;
  let lookStart = 0;
  let last = 0;
  let gaps: number[] = [];
  let works: number[] = [];
  let good = 0;
  let changedAt = 0;
  let upAt = -Infinity;
  let interval = BUDGET;

  const budget = (): number => Math.max(BUDGET, interval);
  const measuring = (): boolean => runs > 0 && doc.visibilityState !== "hidden";
  const lateIn = (list: readonly number[]): number => list.filter((gap) => gap > LATE * budget()).length;

  function move(step: Step): void {
    const now = win.performance.now();
    if (step > guard.now.step && now - upAt < TRY_AGAIN) best = Math.max(best, guard.now.step + 1); // the step up did not hold
    if (step < guard.now.step) upAt = now;
    guard.now.step = step;
    guard.now.why = "frames";
    changedAt = now;
    good = 0;
    for (const handle of [...guard.handles]) handle.recheck();
  }

  function stopLook(next: number | undefined): void {
    win.cancelAnimationFrame(raf);
    raf = 0;
    lookStart = 0;
    win.clearTimeout(timer);
    timer = 0;
    channel?.port1.close();
    channel?.port2.close();
    channel = undefined;
    if (next !== undefined && measuring()) timer = win.setTimeout(look, next);
  }

  /** The screen's own frame interval, from the first quiet frames: a 30 a second screen is not slow, and nor is one that is slower than its budget in a way that only it knows. */
  function learn(): void {
    if (works.length < LEARN / 2) return;
    const gap = median(gaps.slice(0, LEARN));
    if (median(works) > QUIET * gap) return;
    const rate = RATES.map((hz) => 1000 / hz).find((each) => Math.abs(gap - each) <= SNAP * each);
    if (rate !== undefined) interval = rate;
  }

  function tick(now: number): void {
    raf = 0;
    if (!measuring()) return stopLook(undefined);
    // a gap of any length is a frame: a hidden tab ends the look before it can make one, and one long task is one late frame of thirty
    if (last) gaps.push(now - last);
    last = now;
    // a message posted in a frame arrives once that frame's scripts, styles, layout and painting are done: its own work
    channel?.port2.postMessage(now);
    if (gaps.length === LEARN) learn();
    const recent = gaps.slice(-WINDOW);
    // a third of thirty, however many frames a look has had (at ten a second, two seconds are not thirty), and after the screen's rate is known
    if (gaps.length >= LEARN && lateIn(recent) >= DOWN && guard.now.step < STILL) {
      move(guard.now.step + 1);
      return stopLook(SETTLE);
    }
    if (win.performance.now() - lookStart >= LOOK) {
      if (recent.length < WINDOW && lateIn(recent) >= SLOW_LATE && lateIn(recent) * 3 >= recent.length && guard.now.step < STILL) {
        move(guard.now.step + 1);
        return stopLook(SETTLE);
      }
      const work = [...works].sort((a, b) => a - b)[Math.floor(works.length * 0.9)] ?? 0;
      const isGood = recent.length >= WINDOW && works.length >= LEARN && lateIn(recent) <= GOOD_LATE && work <= GOOD_WORK * budget();
      good = isGood ? good + 1 : 0;
      if (good >= GOOD_LOOKS && now - changedAt >= UP_AFTER && guard.now.step > best) move(guard.now.step - 1);
      return stopLook(REST);
    }
    raf = win.requestAnimationFrame(tick);
  }

  function look(): void {
    timer = 0;
    if (raf || !measuring()) return;
    interval = BUDGET; // the screen's rate is learned again each look: a screen can change it (Low Power Mode), and a busy look says nothing
    channel = new win.MessageChannel();
    channel.port1.onmessage = ({ data }) => void works.push(win.performance.now() - (data as number));
    lookStart = win.performance.now();
    last = 0;
    gaps = [];
    works = [];
    raf = win.requestAnimationFrame(tick);
  }

  function onVisible(): void {
    if (doc.visibilityState === "hidden") stopLook(undefined);
    else if (runs > 0 && !raf && !timer) look();
  }

  function open(): void {
    if (runs++ > 0) return;
    doc.addEventListener("visibilitychange", onVisible);
    look();
  }

  function close(): void {
    if (--runs > 0) return;
    runs = 0;
    doc.removeEventListener("visibilitychange", onVisible);
    stopLook(undefined);
  }

  guards.set(win, guard);
  return guard;
}

/** The element, then the host of each shadow tree around it: an observer and a walk up both stop at a shadow root. */
function* outward(root: Element): Generator<Element> {
  for (let at: Element | undefined = root; at; ) {
    yield at;
    const top = at.getRootNode();
    at = top.nodeType === 11 ? (top as ShadowRoot).host : undefined;
  }
}

/** The pinned step of the nearest element around `root` that says anything: `auto` (or a word that is no level) stops the walk, unpinned. */
function pinOf(root: Element): Step | undefined {
  for (const around of outward(root)) {
    const at = around.closest(`[${SPEED_ATTRIBUTE}]`);
    if (at) {
      const step = LEVELS.indexOf(at.getAttribute(SPEED_ATTRIBUTE) as Level);
      return step >= 0 ? step : undefined;
    }
  }
  return undefined;
}

/**
 * What one piece may run, and when that changes. Heavy effects ask the guard "what may I run?" and hear each change. Less motion
 * (`motion`: the piece's own, or the one the library works out for it) and Save-Data give `still`, then the page's pin, then the
 * frames: the visitor's ask beats the page's pin, and both stop all timing for this piece.
 */
export function watchSpeed(root: HTMLElement, signal: AbortSignal, motion: Pick<Motion, "reduced" | "onChange"> = watchMotion(root, signal)): Speed {
  // a piece cloned from a template has no window until it is on a page: the script's page stands in
  const doc = root.ownerDocument.defaultView ? root.ownerDocument : document;
  const win = doc.defaultView as Page;
  const guard = guardOf(win, doc);
  const lessData = win.matchMedia("(prefers-reduced-data: reduce)");
  const connection = (win.navigator as { connection?: EventTarget & { saveData?: boolean } }).connection;
  const listeners: ((level: Level, why: Why) => void)[] = [];
  const runs = new Set<{ join(): void; leave(): void }>();

  const savesData = (): boolean => connection?.saveData === true || lessData.matches;
  function read(): { step: Step; why: Why } {
    if (savesData()) return { step: STILL, why: "data" };
    if (motion.reduced) return { step: STILL, why: "motion" };
    const pin = pinOf(root);
    if (pin !== undefined) return { step: pin, why: "pinned" };
    return { step: guard.now.step, why: guard.now.why };
  }
  /** Only the guard's own answer is timed: a level set by the visitor or the page needs no frames. */
  const isTimed = (answer: { why: Why }): boolean => answer.why === "start" || answer.why === "frames";

  let told = read();
  const handle: Handle = {
    recheck() {
      if (signal.aborted) return;
      const now = read();
      if (isTimed(now) !== isTimed(told)) for (const one of runs) isTimed(now) ? one.join() : one.leave();
      const was = told;
      told = now;
      if (now.step !== was.step || now.why !== was.why) for (const listener of [...listeners]) listener(LEVELS[now.step]!, now.why);
    },
  };
  guard.handles.add(handle);

  motion.onChange(handle.recheck);
  // two observers, as the motion's: the pin may be put on anything around the piece, or on the page later
  const pins = new MutationObserver(handle.recheck);
  const anywhere = { attributeFilter: [SPEED_ATTRIBUTE], subtree: true };
  pins.observe(doc.documentElement, anywhere);
  for (const at of outward(root)) pins.observe(at.getRootNode(), anywhere);
  lessData.addEventListener("change", handle.recheck, { signal });
  connection?.addEventListener("change", handle.recheck, { signal });
  signal.addEventListener("abort", () => {
    pins.disconnect();
    for (const one of runs) one.leave();
    runs.clear();
    guard.handles.delete(handle);
  });

  return {
    get level() {
      return LEVELS[told.step]!;
    },
    get why() {
      return told.why;
    },
    onChange: (listener) => void listeners.push(listener),
    run() {
      if (signal.aborted) return () => {};
      let open = false;
      const one = {
        join: () => void (!open && ((open = true), guard.open())),
        leave: () => void (open && ((open = false), guard.close())),
      };
      runs.add(one);
      if (isTimed(told)) one.join();
      return () => {
        one.leave();
        runs.delete(one);
      };
    },
  };
}
