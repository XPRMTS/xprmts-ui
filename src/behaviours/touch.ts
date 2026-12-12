export interface Point {
  readonly clientX: number;
  readonly clientY: number;
}

export interface Touched {
  /** A real pointer is over it, or the keyboard is on it. Never a finger. */
  near?(on: boolean): void;
  /** It goes down, under that point. From the keyboard there is none. */
  press?(at: Point | undefined): void;
  /** The pointer moves while it is down. */
  drag?(at: Point): void;
  /** It comes up. `true`: let go on it, so the browser does what it does. `false`: slid off, scrolled away, or left. */
  release?(done: boolean): void;
}

/**
 * Tells a piece how it is being touched, in the same four words for mouse, pen, finger and keyboard. It only watches: the
 * click, the link and the scroll stay the browser's own. Slide off and back on, and it goes down again, as a button does.
 */
export function onTouch(root: HTMLElement, signal: AbortSignal, { near, press, drag, release }: Touched, keys: readonly string[] = ["Enter", " "]): void {
  const page = root.ownerDocument;
  let over = false;
  let focused = false;
  let told = false;
  let pointer: number | undefined; // the one that went down here, until it comes up anywhere
  let down = false;

  const approach = (): void => {
    if (told !== (over || focused)) near?.((told = !told));
  };
  const goDown = (at?: Point): void => {
    if (down) return;
    down = true;
    press?.(at);
  };
  const comeUp = (done: boolean): void => {
    if (!down) return;
    down = false;
    release?.(done);
  };

  root.addEventListener("pointerenter", (event) => {
    over = event.pointerType !== "touch";
    if (event.pointerId === pointer) goDown(event);
    approach();
  }, { signal });
  root.addEventListener("pointerleave", () => {
    over = false;
    comeUp(false);
    approach();
  }, { signal });
  root.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    pointer = event.pointerId;
    // a finger is tied to what it first touched, and would never be told that it left
    const touched = event.target as Element | null;
    if (touched?.hasPointerCapture?.(event.pointerId)) touched.releasePointerCapture(event.pointerId);
    goDown(event);
  }, { signal });
  root.addEventListener("pointermove", (event) => {
    if (down && event.pointerId === pointer) drag?.(event);
  }, { signal });
  for (const end of ["pointerup", "pointercancel"] as const) {
    page.addEventListener(end, (event) => {
      if (event.pointerId !== pointer) return;
      pointer = undefined;
      comeUp(end === "pointerup");
    }, { signal, capture: true });
  }

  root.addEventListener("keydown", ({ key, repeat, target }) => {
    if (target === root && !repeat && keys.includes(key)) goDown();
  }, { signal });
  // a press can disable the button that has the focus, and then the button is not told that the key came up
  page.addEventListener("keyup", ({ key }) => {
    if (pointer === undefined && keys.includes(key)) comeUp(true);
  }, { signal, capture: true });
  root.addEventListener("focus", () => {
    focused = root.matches(":focus-visible");
    approach();
  }, { signal });
  root.addEventListener("blur", () => {
    focused = false;
    if (pointer === undefined) comeUp(false);
    approach();
  }, { signal });
}
