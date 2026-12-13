/** Right above what has the focus, while that got it by hand. The token stylesheet takes the focus ring away in there. */
export const HAND_ATTRIBUTE = "data-xpui-hand";

/** What is typed into: there the ring says where the letters go, also to a mouse. */
const TYPED = 'textarea, select, [contenteditable], input:not([type="radio"], [type="checkbox"], [type="range"], [type="button"], [type="submit"], [type="reset"])';
/** These go on from where the focus is, so whoever presses one wants to see where that is. */
const MOVES = /^(?:Tab|Arrow|Home$|End$|Page)/;
/** These say nothing about how somebody works, and least of all the one that takes a picture of the screen. */
const SILENT = /^(?:Shift|Control|Alt|AltGraph|Meta|CapsLock|PrintScreen|F\d+|Unidentified)$/;

/** What holds the page: a press beside everything gives it the focus. A mark right above it would style all of the page again, so it gets none. */
const isGround = (at: Element): boolean => {
  if (at.closest("[data-xpui]")) return false;
  try {
    return at.matches("main, :has(main)");
  } catch {
    return at.matches("main") || at.querySelector("main") !== null; // a browser without :has, as Firefox before 121
  }
};

/** Every script on a page brings its own copy of this file, and they share the one that came first. */
const KEY = Symbol.for("xpui.hand");
/**
 * Where the attribute stands: above the whole piece, because some rings are drawn around it and not around the part that has
 * the focus, and no higher. The ring's width is inherited, so on the html element every press would style the whole page again
 * (3708 elements, 101 ms, on the overview of Dec 12 2026).
 */
export function homeOf(at: Element): Element {
  // In a shadow root: on its outermost host. The page's stylesheet reaches no further, and a focus that moves inside one
  // shadow root is not told to the page, so every piece in there has to share the one place.
  const hostOf = (one: Element): Element | undefined => (one.getRootNode?.() as Partial<ShadowRoot> | undefined)?.host;
  let host = hostOf(at);
  if (host) {
    for (let out = hostOf(host); out; out = hostOf(out)) host = out;
    return host;
  }
  const layer = at.parentElement?.closest("dialog, [popover]");
  if (layer) return layer;
  let top = at.closest("label") ?? at; // what is no piece often draws the ring on its label
  for (let root = at.closest("[data-xpui]"); root; root = root.parentElement?.closest("[data-xpui]") ?? null) top = root;
  return top.parentElement ?? top;
}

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
  let home: Element | undefined; // what has the attribute now
  let byHand = false; // how what has the focus got it
  let nextByHand = false; // how the next one would
  const isTyped = (event: Event): boolean => (event.composedPath()[0] as Element).closest?.(TYPED) != null;
  const show = (event: Event): void => {
    const at = event.composedPath()[0] as Element;
    const next = byHand && !isTyped(event) && !isGround(at) ? homeOf(at) : undefined;
    if (next !== home) home?.removeAttribute(HAND_ATTRIBUTE);
    home = next;
    home?.setAttribute(HAND_ATTRIBUTE, "");
  };

  function hear(event: Event): void {
    if (event.type === "pointerdown") {
      nextByHand = true;
      // A press on what has the focus already brings no new focus, nor does one that moves it inside the shadow root that
      // has it: the press is all the page hears. Nor one beside it where its mark would stand too, which keeps the focus where
      // it is, as a slider's bar around its field (not what is typed into: there the ring stays)
      const now = page.activeElement;
      const path = now && now !== page.body ? event.composedPath() : [];
      const at = path[0] as Partial<Element> | undefined;
      if (now && (path.includes(now) || (at?.closest && !now.closest(TYPED) && homeOf(at as Element) === homeOf(now)))) {
        byHand = true;
        show(event);
      }
      return;
    }
    if (event.type === "focusin") {
      if (!(event.composedPath()[0] as Partial<Element> | undefined)?.closest) return; // a page's own script can send one from the document, and then nothing got the focus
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
      home?.removeAttribute(HAND_ATTRIBUTE);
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
export const isByKey = (at: Element): boolean => at.matches(":focus-visible") && !homeOf(at).hasAttribute(HAND_ATTRIBUTE);
