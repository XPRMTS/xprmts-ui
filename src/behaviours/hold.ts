import { everyFrame, type PieceContext } from "../core/runtime/index.ts";
import type { Spring } from "../core/spring.ts";
import { pointIn } from "./point.ts";
import { createSprings } from "./springs.ts";
import { FINGER_MS, type Point } from "./touch.ts";

/** How far beside the button a hold still counts. A thumb rolls, and that is no letting go. */
const BESIDE = 24;
/** A finger that moves further than this before it has settled scrolls the page. */
const STILL = 6;

export interface Press {
  /** `click` is one that no pointer and no key made: a screen reader or a voice. */
  readonly by: "pointer" | "key" | "click";
  /** In the root's own pixels. Only a pointer has a place. */
  readonly point?: { readonly x: number; readonly y: number };
  readonly pointerType?: string;
}

export interface HoldSetup {
  /** What Space and Enter hold, and what a pointer may leave by no more than 24px. */
  readonly button: HTMLElement;
  /** Whether a press that lands here starts a hold. */
  accepts(target: Element): boolean;
  /** Nothing to full, at a steady rate and at every speed of the page. Left out: no end, it lasts as long as someone holds. */
  readonly holdMs?: number;
  /** How the charge falls back. */
  readonly back: Spring;
  /** How long nobody is told of a finger, 70ms if left out: a flick that scrolls leaves no trace. The time still counts. */
  readonly quietMs?: number;
  /** How long a finger can still turn into a scroll, `quietMs` if left out. A piece that shows little at first gives it longer. */
  readonly settleMs?: number;
}

export interface HoldTold {
  /** Somebody holds. A finger is told after `quietMs`, or when it lifts. After a `click` nothing else follows: the piece decides. */
  start?(press: Press): void;
  /** 0 to 1, each frame that it changes, up or down. Never without `holdMs`. */
  charge?(share: number): void;
  /** `let-go`: a person did, by lifting, sliding off, Escape or pressing again. `taken`: a scroll, the window, the focus or `drain()`. */
  end?(how: "let-go" | "taken"): void;
  /** Once, and no `end` with it. */
  full?(): void;
}

export interface Hold {
  /** Charges to full with nobody holding. A press on the way there, or Escape, lets go. */
  run(): void;
  /** Set clear when the caller animates the return separately from the next hold. */
  drain(clear?: boolean): void;
}

/** The other way round from `pointIn`: where on the screen a place in the root is. The light wants to know. */
export function onScreen(root: HTMLElement, { x, y }: NonNullable<Press["point"]>): Point {
  const box = root.getBoundingClientRect();
  return { clientX: box.left + x * (box.width / root.offsetWidth || 1), clientY: box.top + y * (box.height / root.offsetHeight || 1) };
}

/**
 * A charge that fills while something is held, and falls back when it is let go. A new hold carries on from where the charge is.
 * It draws nothing and doesn't know what the charge is for. One press alone never charges more than it lasted.
 */
export function createHold(
  { root, motion, signal }: Pick<PieceContext<object>, "root" | "motion" | "signal">,
  { button, accepts, holdMs, back, quietMs = FINGER_MS, settleMs = quietMs }: HoldSetup,
  { start, charge, end, full }: HoldTold,
): Hold {
  const page = root.ownerDocument;
  let by: "pointer" | "key" | "run" | undefined;
  let isFull = false;
  let isTicking = false;
  let told = 0;
  /**
   * The first pointer that is down, wherever that was. It is `ours` while it can still become a hold or is one, and once it was
   * `held` the page stays where it is until it comes up.
   */
  let down: { readonly id: number; readonly event: PointerEvent; readonly since: number; ours: boolean; held: boolean; scrolls: boolean } | undefined;
  let coming: ReturnType<typeof setTimeout> | undefined; // a finger that went down, and is not told yet
  let heldKey: string | undefined; // until it comes up, wherever the focus is by then

  const charges = createSprings({ root, motion, signal }, { share: 0 }, ({ share }) => {
    if (share !== told) charge?.((told = share));
  });

  /** Counted in frames that were seen: while the page hangs, nothing fills. */
  function step(seconds: number): boolean {
    if (!by || holdMs === undefined) return (isTicking = false);
    const share = Math.min(1, charges.now.share + (seconds * 1000) / holdMs);
    if (share === 1) {
      // settled before anyone is told: whoever hears of it may start the next thing at once
      isFull = true;
      by = undefined;
      isTicking = false;
    }
    charges.set({ share });
    if (!(share >= 1)) return true; // only a share that is really full is full: NaN is not
    full?.();
    return false;
  }

  function fill(ms = 0): void {
    if (!by || holdMs === undefined) return;
    charges.set({ share: Math.min(1, charges.now.share + ms / holdMs) });
    if (isTicking) return;
    isTicking = true;
    everyFrame(step, signal);
  }

  function stop(how: "let-go" | "taken"): void {
    if (!by) return;
    by = undefined;
    end?.(how);
    if (!by && !isFull) charges.to({ share: 0 }, back);
  }

  function begin(press: Press, ms = 0): void {
    if (by === "run") return stop("let-go");
    if (by || isFull) return;
    if (press.by !== "click") by = press.by;
    start?.(press);
    if (press.by !== "click") fill(ms);
  }

  // ---- pointers

  function settle(counts: boolean): void {
    if (coming === undefined || !down) return;
    clearTimeout(coming);
    coming = undefined;
    if (counts) beginAt(down.event, Math.min(quietMs, performance.now() - down.since));
  }
  function beginAt(event: PointerEvent, ms?: number): void {
    if (down) down.held = true;
    const { x, y } = pointIn(root, event);
    begin({ by: "pointer", point: { x, y }, pointerType: event.pointerType }, ms);
  }
  function goDown(event: PointerEvent): void {
    down = { id: event.pointerId, event, since: performance.now(), ours: true, held: false, scrolls: false };
    if (event.pointerType === "touch") coming = setTimeout(settle, quietMs, true);
    else beginAt(event);
  }
  function comeUp(how: "let-go" | "taken"): void {
    settle(how === "let-go");
    down = undefined;
    if (by === "pointer") stop(how);
  }
  const isAway = (event: PointerEvent): boolean => {
    const { x, y, width, height } = pointIn(button, event);
    return Math.max(-x, x - width, -y, y - height) > BESIDE;
  };
  const hasSettled = ({ timeStamp }: Event): boolean => down !== undefined && timeStamp - down.event.timeStamp >= settleMs;

  const onPage = { signal, capture: true };
  page.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary) return;
    if (down) comeUp("let-go"); // it came up, and nobody said so
    down = { id: event.pointerId, event, since: 0, ours: false, held: false, scrolls: false };
  }, onPage);
  root.addEventListener("pointerdown", (event) => {
    if (event.isPrimary && event.button === 0 && accepts(event.target as Element)) goDown(event);
  }, { signal });
  page.addEventListener("pointermove", (event) => {
    if (event.pointerId !== down?.id) return;
    if (!(event.buttons & 1)) return comeUp("let-go");
    if (!down.ours) return;
    const { clientX, clientY } = down.event;
    if (event.pointerType === "touch" && !hasSettled(event) && Math.hypot(event.clientX - clientX, event.clientY - clientY) > STILL) {
      settle(false);
      down.ours = false;
      down.scrolls = true;
      if (by === "pointer") stop("taken");
    } else if (isAway(event)) {
      settle(false);
      down.ours = false;
      if (by === "pointer") stop("let-go");
    }
  }, onPage);
  // WebKit leaves the first event of a press out after a link was dragged: the hold begins with the first one that comes
  root.addEventListener("pointermove", (event) => {
    if (!down && event.isPrimary && event.buttons & 1 && accepts(event.target as Element)) goDown(event);
  }, { signal });
  page.addEventListener("pointerup", ({ pointerId }) => pointerId === down?.id && comeUp("let-go"), onPage);
  page.addEventListener("pointercancel", ({ pointerId }) => pointerId === down?.id && comeUp("taken"), onPage);

  // A browser takes a thumb that drifts for a scroll, however long it was held. It only listens if this is here before the touch
  root.addEventListener("touchmove", (event) => {
    if (down?.held && !down.scrolls && hasSettled(event) && event.cancelable) event.preventDefault();
  }, { signal, passive: false });
  // a finger that rests long enough would open the browser's own menu
  root.addEventListener("contextmenu", (event) => {
    if (by === "pointer" || down?.held) event.preventDefault();
  }, { signal });

  // ---- keys

  const isOurs = ({ key, ctrlKey, metaKey, altKey }: KeyboardEvent): boolean => (key === "Enter" || key === " ") && !ctrlKey && !metaKey && !altKey;
  button.addEventListener("keydown", (event) => {
    if (!isOurs(event)) return;
    event.preventDefault(); // neither a scroll nor the button's own click
    if (event.repeat || !accepts(button)) return;
    heldKey = event.key;
    begin({ by: "key" });
  }, { signal });
  page.addEventListener("keydown", (event) => {
    if (event.key === heldKey) {
      if (event.repeat) event.preventDefault(); // what has the focus by now is not pressed by it
      else heldKey = undefined;
    }
    if (event.key !== "Escape" || !by) return;
    event.preventDefault(); // this one was for the hold, and not for a dialog around it
    stop("let-go");
  }, onPage);
  page.addEventListener("keyup", (event) => {
    if (event.key !== heldKey) return;
    event.preventDefault();
    heldKey = undefined;
    if (by === "key") stop("let-go");
  }, onPage);
  button.addEventListener("blur", () => by === "key" && stop("taken"), { signal });

  // first, so that a press that makes the piece run is not the one that stops it
  root.addEventListener("click", (event) => {
    if ((event.detail === 0 || by === "run") && accepts(event.target as Element)) begin({ by: "click" });
  }, onPage);

  // ---- the page goes away

  const lose = (): void => {
    settle(false);
    if (down) down.ours = false;
    if (by !== "run") stop("taken");
  };
  page.defaultView?.addEventListener("blur", lose, { signal });
  page.addEventListener("visibilitychange", () => page.visibilityState === "hidden" && lose(), { signal });
  signal.addEventListener("abort", () => clearTimeout(coming));

  return {
    run() {
      if (by || isFull || holdMs === undefined) return;
      by = "run";
      fill();
    },
    drain(clear = false) {
      const wasFull = isFull;
      isFull = false;
      if (by) stop("taken");
      if (clear) charges.set({ share: 0 });
      else if (wasFull) charges.to({ share: 0 }, back);
    },
  };
}
