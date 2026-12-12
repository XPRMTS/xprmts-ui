import type { PieceContext } from "../core/runtime/index.ts";
import { ADRIFT, upward } from "./floating.ts";

/**
 * Why a layer should close: Escape, a press outside, another one that opened (or the one it stands in, which closed), or
 * the focus or the opener that went away.
 */
export type Reason = "escape" | "outside" | "other" | "left";

export interface LayerOptions {
  /** Closes the panel. The layer only asks: call `closed()` when you do it, or leave the panel open. */
  close(reason: Reason): void;
  /** False: neither a press outside nor the focus going elsewhere asks. For what has to be answered. */
  readonly outside?: boolean;
  /** "panel": the focus goes in, to `[autofocus]`, else the first control, else the panel. "opener": it stays where it is. */
  readonly focus?: "panel" | "opener";
  /** Give it `tabStays`, and Tab stays inside. A native `<dialog>` that is modal does that alone. */
  readonly trap?: Trap;
}

type Trap = (event: KeyboardEvent, panel: HTMLElement) => void;

export interface Layer {
  readonly isOpen: boolean;
  /** Escape would close this one. */
  readonly isTop: boolean;
  /** The panel opens. Everything open that it does not stand in is asked to close. */
  open(): void;
  /**
   * The panel closes: call it when the closing movement starts. The focus goes back, unless it has moved on by itself. A
   * native dialog that the browser has closed is noticed.
   */
  closed(): void;
}

/**
 * One opening. A layer that opens again gets a new one, so nothing meant for the last opening reaches this.
 *
 * This and `Stack` hang on the document, and pieces of different ages share them: the copy of this code that came first runs
 * the stack for all. So the two shapes stay as they are for good. A later version may add a field if it is optional; it says
 * here what is true without it, and nothing that a copy does not know may stop it. What only some pieces need is a function
 * on their own layer, such as `trap`: the stack may be run by a piece that has none.
 */
interface Open {
  readonly panel: HTMLElement;
  ask(reason: Reason): void;
  /** What a press on is not outside. */
  readonly opener?: HTMLElement | undefined;
  /** The one it stands in. Without it, it stands on the page. */
  readonly parent?: Open | undefined;
  /** Only `false` says that it has to be answered. */
  readonly outside?: boolean;
  /** Called for each Tab while it is the topmost. With one, it covers the page. */
  readonly trap?: Trap | undefined;
  /** Where the focus would go if it closed now, the best first. Not each of them has to be able to take it. */
  homes?(): readonly HTMLElement[];
}

/** What is open on a page, lowest first. The rule about its shape is above. */
interface Stack {
  readonly open: Open[];
  add(layer: Open): void;
  remove(layer: Open): void;
}

/** A finger has come up, and its click follows: how long to wait for one. Not every press on an iPhone gets a click. */
const CLICK_WAIT = 100;

const isElement = (node: EventTarget | undefined): node is HTMLElement => (node as Node | undefined)?.nodeType === 1;

/** The element with the focus, also inside shadow trees. `near` finds it in a closed one that it is in itself. */
export function focusedFrom(near: Node): Element | null {
  let at = (near.getRootNode() as Document | ShadowRoot).activeElement ?? near.ownerDocument!.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  return at;
}

/** Everything inside, in the order Tab goes through it, also what a slot shows and what is in a shadow tree. */
function* inside(from: Element): Generator<HTMLElement> {
  const slotted = from.localName === "slot" ? (from as HTMLSlotElement).assignedElements({ flatten: true }) : [];
  for (const at of slotted.length > 0 ? slotted : (from.shadowRoot ?? from).children) {
    yield at as HTMLElement;
    yield* inside(at);
  }
}

const takesFocus = (at: HTMLElement): boolean =>
  at.tabIndex >= 0 && !at.matches(":disabled, [inert], [inert] *") && at.checkVisibility({ visibilityProperty: true });

/** Puts the focus into a panel, unless it is there already. False when the panel is not shown yet: it cannot take it. */
function enter(panel: HTMLElement): boolean {
  if (!panel.checkVisibility()) return false;
  if (upward(focusedFrom(panel)).includes(panel)) return true;
  const all = [...inside(panel)];
  const first = all.find((at) => at.hasAttribute("autofocus")) ?? all.find(takesFocus);
  if (!first && !panel.hasAttribute("tabindex")) panel.tabIndex = -1;
  (first ?? panel).focus();
  return true;
}

/** For `trap`: Tab goes round in the panel, and comes in from outside. */
export const tabStays: Trap = (event, panel) => {
  const all = [...inside(panel)].filter(takesFocus);
  // a group of radio buttons is one stop
  const stop = (at: Element | undefined | null): unknown => ((at as HTMLInputElement | null)?.type === "radio" && (at as HTMLInputElement).name) || at;
  const now = focusedFrom(panel) as HTMLElement;
  if (all.includes(now) && stop(now) !== stop(all.at(event.shiftKey ? 0 : -1))) return;
  event.preventDefault();
  (all.at(event.shiftKey ? -1 : 0) ?? panel).focus();
};

/** Not while an input method has the key: 229, because Safari has already ended the composition by then. */
const isFree = (event: KeyboardEvent): boolean => !event.defaultPrevented && !event.isComposing && event.keyCode !== 229;

/**
 * Escape alone, for what is not a layer: a tooltip closes nothing, and nothing closes it. It hears the key before the layers
 * do, and takes it, so the next press is for what is open below. `signal` is for as long as the panel is shown.
 */
export function onEscape(panel: HTMLElement, signal: AbortSignal, close: () => void): void {
  const hear = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || !isFree(event)) return;
    event.preventDefault();
    if (!event.repeat) close();
  };
  panel.ownerDocument.defaultView!.addEventListener("keydown", hear, { signal, capture: true });
}

function createStack(page: Document): Stack {
  const open: Open[] = [];
  let life: AbortController | undefined; // while anything is open
  let pressed: { readonly pointer: number; readonly on: readonly Open[] } | undefined;
  let wait: ReturnType<typeof setTimeout> | undefined;
  let asked: readonly Open[] = []; // by the last press

  /** Whether something happened in a layer, at its opener, or in what stands in it. */
  const holds = (layer: Open, path: readonly EventTarget[]): boolean =>
    path.includes(layer.panel) ||
    (layer.opener !== undefined && path.includes(layer.opener)) ||
    // a closed shadow tree does not say where in it. Better open for too long than closed under the finger
    upward(layer.panel).some((at) => (at as ShadowRoot).mode === "closed" && (at as ShadowRoot).host === path[0]) ||
    open.some((other) => other.parent === layer && holds(other, path));

  /** The layers that something happened outside of, topmost first. One that has to be answered covers what is below it. */
  function leftOut(path: readonly EventTarget[]): Open[] {
    const out: Open[] = [];
    for (const layer of open.toReversed()) {
      if (holds(layer, path)) continue;
      // a press beside a menu in a dialog closes the menu, and the next one the dialog
      if (layer.outside === false || (out.length > 0 && (layer.trap || layer.panel.localName === "dialog"))) break;
      out.push(layer);
    }
    return out;
  }

  function ask(layers: readonly Open[], reason: Reason): void {
    for (const layer of layers) if (open.includes(layer)) layer.ask(reason);
  }

  function settle(): void {
    clearTimeout(wait);
    const due = pressed;
    wait = pressed = undefined;
    if (due) ask((asked = due.on), "outside");
  }

  function press(event: PointerEvent): void {
    if (!event.isPrimary) return;
    const path = event.composedPath();
    const [on] = path;
    if (isElement(on) && on.localName === "dialog") {
      // the dim page around a dialog belongs to the dialog, as the browser sees it
      const { left, top, right, bottom } = on.getBoundingClientRect();
      if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) path.shift();
    }
    if (wait !== undefined) settle(); // one that never came up, as after a dragged link in Safari, was no press
    pressed = { pointer: event.pointerId, on: leftOut(path) };
    if (event.pointerType === "mouse") settle();
  }

  /**
   * A finger or a pen may be about to scroll, so it counts when it comes up. Then its click is still on the way, and would
   * land on what was under a panel that is gone at once: it goes first.
   */
  function lift({ pointerId }: PointerEvent): void {
    if (pointerId === pressed?.pointer) wait = setTimeout(settle, CLICK_WAIT);
  }

  function left(path: readonly EventTarget[]): void {
    if (pressed) return; // the press says it
    // a press moves the focus as well. One that has stayed open is not asked twice about it
    const isAsked = (layer: Open): boolean => asked.includes(layer);
    // as a dialog closes, the browser puts the focus back: its `closed` is on the way
    const isClosing = ({ panel }: Open): boolean => panel.localName === "dialog" && !(panel as HTMLDialogElement).open;
    ask(leftOut(path).filter((layer) => !isAsked(layer) && !isClosing(layer)), "left");
  }

  /** Whether the key is for a modal dialog that is not ours, and that does not have our topmost in it. */
  function isForOther(event: KeyboardEvent, top: Open): boolean {
    const dialog = event.composedPath().find((at) => isElement(at as Node) && (at as Element).matches("dialog:modal")) as Element | undefined;
    return dialog !== undefined && !upward(top.panel).includes(dialog) && !open.some(({ panel }) => panel === dialog);
  }

  function key(event: KeyboardEvent): void {
    const top = open.at(-1);
    asked = [];
    if (!top || !isFree(event)) return;
    if (event.key === "Tab") top.trap?.(event, top.panel);
    if (event.key !== "Escape" || isForOther(event, top)) return;
    event.preventDefault(); // or a native dialog further down closes as well
    if (!event.repeat) top.ask("escape");
  }

  /** A native dialog is about to close, by a key or by the back gesture of a phone, which is no key. */
  function cancel(event: Event): void {
    if (event.target !== event.currentTarget) return; // a file picker inside it
    event.preventDefault();
    open.at(-1)?.ask("escape");
  }

  /** A press in another document is not told here, but it takes the focus there: into a frame, or out of this one. */
  function away(): void {
    const at = page.activeElement;
    if (at?.localName === "iframe") left(upward(at));
    // and not into another window
    else if (page.defaultView!.frameElement?.ownerDocument.hasFocus()) left([]);
  }

  return {
    open,
    add(layer) {
      open.push(layer);
      if (!life) {
        const { signal } = (life = new AbortController());
        const early = { signal, capture: true };
        page.addEventListener("pointerdown", press, early);
        page.addEventListener("pointerup", lift, early);
        page.addEventListener("pointercancel", () => (pressed = undefined), early);
        page.addEventListener("click", () => wait !== undefined && settle(), early);
        page.addEventListener("focusin", (event) => left(event.composedPath()), early);
        // late, so that what is inside can keep the key for itself
        page.addEventListener("keydown", key, { signal });
        page.defaultView!.addEventListener("blur", away, { signal });
      }
      for (const at of upward(layer.panel)) {
        if (isElement(at) && at.localName === "dialog") at.addEventListener("cancel", cancel, { signal: life.signal });
      }
    },
    remove(layer) {
      open.splice(open.indexOf(layer), 1);
      if (open.length > 0) return;
      life?.abort();
      clearTimeout(wait);
      life = wait = pressed = undefined;
      asked = [];
    },
  };
}

/**
 * The page's one stack. Every piece brings its own copy of this code, so a variable here would be one per piece. The name is
 * for good, as the shape is.
 */
function stackOf(page: Document): Stack {
  const shared = page as unknown as Record<symbol, Stack | undefined>;
  return (shared[Symbol.for("xpui.layers")] ??= createStack(page));
}

/**
 * Who closes when, and where the focus goes, for everything that opens over the page. `opener` may be a frame around the
 * real control. Without one, the focus goes back to what had it.
 */
export function createLayer(
  { panel, opener, signal }: Pick<PieceContext<object>, "signal"> & { readonly panel: HTMLElement; readonly opener?: HTMLElement | undefined },
  { close, outside = true, focus = "panel", trap }: LayerOptions,
): Layer {
  let now: Open | undefined;
  let stack: Stack;
  let last: Reason | undefined;
  let was: Open | undefined; // the last opening
  let had: HTMLElement | undefined; // the part of the opener that had the focus
  let before: readonly HTMLElement[] = []; // and what had it, wherever that was
  let entered = true; // false: the focus could not go in yet
  let owed = false; // the focus could not go back yet

  /** Where the focus is, as a path. Empty when it is nowhere: browsers say the body then. */
  const focusPath = (): Node[] => {
    const at = focusedFrom(panel);
    return at === panel.ownerDocument.body ? [] : upward(at);
  };
  /** The visitor is somewhere else with it. */
  const isElsewhere = (path = focusPath()): boolean => path.length > 0 && !path.includes(panel);

  function remember(): void {
    const path = focusPath();
    if (path.includes(panel)) return;
    // a row of a menu had it, and the menu closes now or soon: after the row comes where the menu's own focus came from
    const around = stackOf(panel.ownerDocument).open.filter((other) => path.length === 0 || path.includes(other.panel));
    before = [...new Set([...path.slice(0, 1), ...around.toReversed().flatMap((other) => other.homes?.() ?? [])])] as HTMLElement[];
    had = opener && path.includes(opener) ? (path[0] as HTMLElement) : undefined;
  }

  const homes = (): HTMLElement[] =>
    [had, opener, ...(opener ? [...inside(opener)].filter(takesFocus) : []), ...before].filter((at) => at?.isConnected) as HTMLElement[];

  function giveBack(): void {
    const path = focusPath();
    // after a press beside it the visitor is done here. A phone would bring its keyboard back
    if (isElsewhere(path) || (path.length === 0 && last === "outside" && !owed)) return;
    owed = true;
    for (const at of homes()) {
      // no scrolling under a press, nor back to an opener that the visitor has just scrolled away
      at.focus({ preventScroll: last === "outside" || last === "left" });
      if (!isElsewhere()) continue;
      owed = false;
      return;
    }
    if (!was?.parent) return;
    (path[0] as HTMLElement | undefined)?.blur(); // this panel can stand inside that one, and count as being in it
    enter(was.parent.panel);
  }

  function closed(): void {
    if (!now) return;
    was = now;
    now = undefined;
    for (const other of stack.open.toReversed()) if (other.parent === was) other.ask("other");
    stack.remove(was);
    giveBack();
  }

  const on = (type: string, run: (event: Event) => void): void => panel.addEventListener(type, run, { signal });
  // showing a panel can move the focus into it, and then it is too late to see where it was
  on("beforetoggle", remember);
  // `open` came before the panel was shown
  on("toggle", () => now && !entered && (entered = enter(panel)));
  // the browser closed the dialog. Or `closed` came first, while nothing around a modal dialog could take the focus. This is
  // told a moment later, and by then it can be open again
  on("close", () => {
    if ((panel as HTMLDialogElement).open) return;
    if (now) closed();
    else if (owed) giveBack();
  });
  on(ADRIFT, () => now?.ask("left"));
  // a press on an option would take the focus off the opener. A field has to be able to take it
  if (focus === "opener") on("mousedown", (event) => (event.composedPath()[0] as Element).closest("input, select, textarea, [contenteditable]") ?? event.preventDefault());
  signal.addEventListener("abort", closed);

  return {
    get isOpen() {
      return now !== undefined;
    },
    get isTop() {
      return now !== undefined && stack.open.at(-1) === now;
    },
    open() {
      if (now || signal.aborted) return;
      remember();
      last = undefined;
      stack = stackOf(panel.ownerDocument);
      const around = [...upward(opener), ...upward(panel)];
      for (const other of stack.open.toReversed()) {
        if (!around.includes(other.panel) && stack.open.includes(other)) other.ask("other");
      }
      const parent = stack.open.findLast((other) => around.includes(other.panel));
      // while that one is open, the focus stays in it
      if (parent) before = before.filter((at) => upward(at).includes(parent.panel));
      const ask = (reason: Reason): void => {
        last = reason;
        close(reason);
      };
      now = { panel, opener, parent, outside, trap, homes, ask };
      owed = false;
      stack.add(now);
      entered = focus === "opener" || enter(panel);
    },
    closed,
  };
}
