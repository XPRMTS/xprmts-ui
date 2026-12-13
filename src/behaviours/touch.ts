import { isByKey } from "../core/runtime/index.ts";

export interface Point {
  readonly clientX: number;
  readonly clientY: number;
}

/** A tap, however short, is seen to land: what it lights and opens stays this long from the touch. Nothing that happens waits for it. */
export const SEEN_MS = 150;

/** A finger that goes down may be about to scroll the page. It counts as a press after this long, or as soon as it lifts. */
export const FINGER_MS = 70;

export interface Touched {
  /** A real pointer is over it, or the keyboard is on it. Never a finger. */
  near?(on: boolean): void;
  /** It goes down, under that point. From the keyboard there is none. A finger that scrolls away at once is never told. */
  press?(at: Point | undefined): void;
  /** The pointer moves while it is down. */
  drag?(at: Point): void;
  /**
   * It comes up. `true`: let go on it, so the browser does what it does. `false`: slid off, scrolled away, or left. Only for
   * show: after a short tap it is told a moment later, and Enter on something that opens a dialog counts as left, because the
   * focus has gone there. What has to happen hangs on the click.
   */
  release?(done: boolean): void;
}

/**
 * Tells a piece how it is being touched, in the same four words for mouse, pen, finger and keyboard. It only watches: the
 * click, the link and the scroll stay the browser's own. Slide off and back on, and it goes down again, as a button does.
 *
 * `root` is the element that takes the focus. While it is `disabled` or `aria-disabled` nothing comes near and nothing is
 * pressed. Switched off while it is held, it is told of the release when that comes, though no click follows.
 * A press ends where the pointer leaves, so a thing that is dragged across needs listeners of its own. When the piece ends
 * nothing more is told: it takes off what it has put on.
 */
export function onTouch(root: HTMLElement, signal: AbortSignal, { near, press, drag, release }: Touched, keys: readonly string[] = ["Enter", " "]): void {
  const page = root.ownerDocument;
  let over = false;
  let focused = false;
  let told = false;
  let pointer: number | undefined; // the one that went down here, until it comes up anywhere
  let down = false;
  let since = 0;
  let landing: ReturnType<typeof setTimeout> | undefined; // let go already, and not told yet
  let coming: ReturnType<typeof setTimeout> | undefined; // a finger that went down, and is not told yet
  let finger: Point | undefined; // where that finger is

  const isOff = (): boolean => root.matches(":disabled") || root.getAttribute("aria-disabled") === "true";
  const approach = (): void => {
    if (landing === undefined && !signal.aborted && told !== ((over || focused) && !isOff())) near?.((told = !told));
  };
  const tell = (done: boolean): void => {
    clearTimeout(landing);
    landing = undefined;
    down = false;
    release?.(done);
    approach();
  };
  const goDown = (at?: Point): void => {
    if (landing !== undefined) tell(true);
    if (down || isOff()) return;
    down = true;
    since = performance.now();
    press?.(at);
  };
  const settle = (counts: boolean): void => {
    if (coming === undefined) return;
    clearTimeout(coming);
    coming = undefined;
    if (counts) goDown(finger);
  };
  const touchDown = (event: PointerEvent): void => {
    if (event.pointerType !== "touch") return goDown(event);
    settle(false);
    finger = event;
    coming = setTimeout(settle, FINGER_MS, true);
  };
  const comeUp = (done: boolean): void => {
    settle(done);
    if (!down || landing !== undefined) return;
    const left = SEEN_MS - (performance.now() - since);
    if (done && left > 0) landing = setTimeout(tell, left, true);
    else tell(done);
  };
  /** Its press is over, and nobody will say so: it was dragged away as a link, or the browser kept the end to itself. */
  const lose = (): void => {
    if (pointer === undefined) return;
    pointer = undefined;
    comeUp(false);
  };
  const loseIfUp = ({ pointerId, buttons }: PointerEvent): void => {
    if (pointerId === pointer && !(buttons & 1)) lose();
  };
  // switched on again under a pointer that has not moved, it is near at once
  const switched = new MutationObserver(approach);
  switched.observe(root, { attributeFilter: ["disabled", "aria-disabled"] });
  signal.addEventListener("abort", () => {
    clearTimeout(landing);
    clearTimeout(coming);
    switched.disconnect();
  });

  root.addEventListener("pointerenter", (event) => {
    over = event.pointerType !== "touch";
    loseIfUp(event);
    if (event.pointerId === pointer) touchDown(event);
    approach();
  }, { signal });
  root.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "touch") over = false;
    if (event.pointerId === pointer) comeUp(false);
    approach();
  }, { signal });
  root.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    lose();
    pointer = event.pointerId;
    // a finger is tied to what it first touched, and would never be told that it left
    const touched = event.target as Element | null;
    if (touched?.hasPointerCapture?.(event.pointerId)) touched.releasePointerCapture(event.pointerId);
    touchDown(event);
  }, { signal });
  root.addEventListener("pointermove", (event) => {
    loseIfUp(event);
    if (event.pointerId === pointer) {
      finger = event;
      if (down) drag?.(event);
    }
    // it may have rested here since before the piece was there
    if (event.pointerType !== "touch" && !over) {
      over = true;
      approach();
    }
  }, { signal });
  for (const end of ["pointerup", "pointercancel"] as const) {
    page.addEventListener(end, (event) => {
      if (event.pointerId !== pointer) return;
      pointer = undefined;
      comeUp(end === "pointerup");
    }, { signal, capture: true });
  }

  // from here on the browser carries it, and WebKit sends no end of the pointer at all
  for (const start of ["dragstart", "dragend"] as const) root.addEventListener(start, lose, { signal });

  root.addEventListener("keydown", ({ key, repeat, target }) => {
    if (target === root && !repeat && keys.includes(key)) goDown();
  }, { signal });
  // a press can disable the button that has the focus, and then the button is not told that the key came up
  page.addEventListener("keyup", ({ key }) => {
    if (pointer === undefined && keys.includes(key)) comeUp(true);
  }, { signal, capture: true });
  // not `focus`: that comes first, and how the focus arrived is known only with `focusin`
  root.addEventListener("focusin", ({ target }) => {
    if (target !== root) return;
    focused = isByKey(root);
    approach();
  }, { signal });
  root.addEventListener("blur", () => {
    focused = false;
    if (pointer === undefined) comeUp(false);
    approach();
  }, { signal });
  // a piece that mounts as it comes into view may have the focus already. It hears so once it has set itself up
  queueMicrotask(() => {
    if (signal.aborted || !isByKey(root)) return;
    focused = true;
    approach();
  });
}
