import { pointIn, type Spot } from "../../behaviours/point.ts";

/** Which value: the `i`th name, and the `k`th series there. */
export interface At {
  readonly i: number;
  readonly k: number;
}

/** A finger that has gone this far, more sideways than up, reads. Until then it may be scrolling the page. */
const SIDEWAYS_PX = 6;
const SIDEWAYS = 1.2;

interface Chart {
  readonly root: HTMLElement;
  /** The drawing. It has `touch-action: pan-y`. */
  readonly stage: HTMLElement;
  /** The browser's own slider, unseen: it is the one tab stop, and tells a screen reader what is read. */
  readonly range: HTMLInputElement;
  readonly signal: AbortSignal;
  now(): At | null;
  find(spot: Spot): At;
  /** Reads a value, or none. `spot` is where the hand is while it moves over the drawing. */
  read(at: At | null, spot?: Spot, isFinger?: boolean): void;
  /** The finger that moved over it is gone. What it read last stays. */
  lift(): void;
  /** Where a key leads to from here: so many names on, and so many series up. */
  step(across: number, up: number): At;
}

/** A value is read by mouse, by a finger that moves sideways or taps, and by the keys. */
export function readByHand({ root, stage, range, signal, now, find, read, lift, step }: Chart): void {
  const own = root.ownerDocument;
  let down: { readonly x: number; readonly y: number; reads: boolean } | undefined;
  let byFinger = false;
  let wasDrag = false;
  const on = <Name extends keyof HTMLElementEventMap>(element: HTMLElement, name: Name, tell: (event: HTMLElementEventMap[Name]) => void): void =>
    element.addEventListener(name, tell, { signal });

  on(stage, "pointerdown", (event) => {
    byFinger = event.pointerType === "touch";
    wasDrag = false;
    const { x, y } = pointIn(stage, event);
    down = byFinger ? { x, y, reads: false } : undefined;
  });
  on(stage, "pointermove", (event) => {
    const spot = pointIn(stage, event);
    if (event.pointerType !== "touch") return read(find(spot), spot);
    if (!down) return;
    const [across, along] = [Math.abs(spot.x - down.x), Math.abs(spot.y - down.y)];
    if (!down.reads && across > SIDEWAYS_PX && across > along * SIDEWAYS) {
      down.reads = wasDrag = true;
      stage.setPointerCapture(event.pointerId);
    }
    if (down.reads) read(find(spot), spot, true);
  });
  const up = (): void => {
    if (down?.reads) lift();
    down = undefined;
  };
  on(stage, "pointerup", up);
  on(stage, "pointercancel", up);
  // the mouse has left, and where the keyboard is still on it the chart goes back to that
  on(stage, "pointerleave", (event) => event.pointerType !== "touch" && read(null));
  on(stage, "click", (event) => {
    if (!byFinger || wasDrag) return;
    const spot = pointIn(stage, event);
    const [at, was] = [find(spot), now()];
    read(was?.i === at.i && was.k === at.k ? null : at);
  });
  own.addEventListener("click", ({ target }) => byFinger && !stage.contains(target as Node) && read(null), { signal });

  on(range, "focus", () => range.matches(":focus-visible") && read(now() ?? step(0, 0)));
  on(range, "blur", () => read(null));
  on(range, "keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape") {
      if (now()) event.preventDefault();
      return read(null);
    }
    const onwards = own.defaultView?.getComputedStyle(stage).direction === "rtl" ? -1 : 1;
    const ways: Readonly<Record<string, readonly [across: number, up: number]>> = {
      ArrowRight: [onwards, 0],
      ArrowLeft: [-onwards, 0],
      ArrowUp: [0, 1],
      ArrowDown: [0, -1],
      PageUp: [7, 0],
      PageDown: [-7, 0],
      Home: [-Infinity, 0],
      End: [Infinity, 0],
    };
    const way = ways[event.key];
    if (!way) return;
    event.preventDefault();
    read(now() ? step(...way) : step(0, 0));
  });
  // a screen reader can set the slider without a key
  on(range, "input", () => read(step(Number(range.value) - (now()?.i ?? 0), 0)));
}
