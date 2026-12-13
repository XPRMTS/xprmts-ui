/** On the html element while what has the focus got it by hand. The token stylesheet takes the focus ring away there. */
export const HAND_ATTRIBUTE = "data-xpui-hand";

/** What is typed into: there the ring says where the letters go, also to a mouse. */
const TYPED = 'textarea, select, [contenteditable], input:not([type="radio"], [type="checkbox"], [type="range"], [type="button"], [type="submit"], [type="reset"])';
/** These go on from where the focus is, so whoever presses one wants to see where that is. */
const MOVES = /^(?:Tab|Arrow|Home$|End$|Page)/;
/** These say nothing about how somebody works, and least of all the one that takes a picture of the screen. */
const SILENT = /^(?:Shift|Control|Alt|AltGraph|Meta|CapsLock|PrintScreen|F\d+|Unidentified)$/;

/** Every script on a page brings its own copy of this file, and they share the one that came first. */
const KEY = Symbol.for("xpui.hand");
interface Watched {
  users: number;
  readonly end: () => void;
}

/**
 * The ring is for the keyboard, and a browser lights it on any key, long after a press with the mouse. So this remembers how
 * the focus arrived. What a script gives the focus to, as a panel that opens or closes, goes with how the person got there.
 * Where this does not run, `:focus-visible` is all that counts. Returns what ends it for this caller.
 */
export function watchPage(page: Document, first?: Event): () => void {
  const shared = page as Document & { [KEY]?: Watched };
  const leave = (): void => {
    const watched = shared[KEY];
    if (watched && --watched.users === 0) watched.end();
  };
  if (shared[KEY]) {
    shared[KEY].users++;
    return leave;
  }

  const life = new AbortController();
  const html = page.documentElement;
  let byHand = false; // how what has the focus got it
  let nextByHand = false; // how the next one would
  const isTyped = (event: Event): boolean => (event.composedPath()[0] as Element).closest?.(TYPED) != null;
  const show = (event: Event): void => {
    if (byHand && !isTyped(event)) html.setAttribute(HAND_ATTRIBUTE, "");
    else html.removeAttribute(HAND_ATTRIBUTE);
  };

  function hear(event: Event): void {
    if (event.type === "pointerdown") {
      nextByHand = true;
      return;
    }
    if (event.type === "focusin") {
      byHand = nextByHand;
      return show(event);
    }
    const { key, ctrlKey, metaKey, altKey } = event as KeyboardEvent;
    if (ctrlKey || metaKey || altKey || SILENT.test(key)) return;
    nextByHand = key === "Escape" && byHand; // back to where it came from, and the way it came
    if (!MOVES.test(key) || isTyped(event)) return;
    byHand = false;
    show(event);
  }

  const listen = { signal: life.signal, capture: true, passive: true };
  for (const type of ["pointerdown", "focusin", "keydown"]) page.addEventListener(type, hear, listen);
  // the window gives the focus back to what had it when it comes to the front again
  page.defaultView?.addEventListener("blur", () => void (nextByHand = byHand), { signal: life.signal });
  shared[KEY] = {
    users: 1,
    end() {
      life.abort();
      html.removeAttribute(HAND_ATTRIBUTE);
      delete shared[KEY];
    },
  };
  if (first) {
    // nobody listened before, so the browser has to say how it came here
    if (first.type === "focusin") nextByHand = !(first.target as Element).matches(":focus-visible");
    hear(first);
  }
  return leave;
}

/** Only with the first press or focus: before that a piece may not be on its page yet. */
export function watchHand(root: HTMLElement, signal: AbortSignal): void {
  const first = new AbortController();
  signal.addEventListener("abort", () => first.abort());
  const begin = (event: Event): void => {
    first.abort();
    signal.addEventListener("abort", watchPage(root.ownerDocument, event));
  };
  for (const type of ["pointerdown", "focusin"]) root.addEventListener(type, begin, { signal: first.signal, capture: true, passive: true });
}

/** The focus is here, and came by keyboard. For what is more than a ring, and so can't be left to the stylesheet. */
export const isByKey = (at: Element): boolean => at.matches(":focus-visible") && !at.ownerDocument.documentElement.hasAttribute(HAND_ATTRIBUTE);
