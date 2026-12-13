import { holdPage } from "../../behaviours/behind.ts";
import { createLayer, focusedFrom, type Reason } from "../../behaviours/dismiss.ts";
import { upward } from "../../behaviours/floating.ts";

/** What dialog and drawer have in common: a native `<dialog>` that opens over the page, or stands open in a place of its own. */
export interface Modal {
  /** Where it is to be seen: in its own place, over the page, or on its way out of either. */
  readonly where: "place" | "over" | undefined;
  /**
   * Over the page. True: the browser had opened it before the script was there, so somebody is in it already. "refused": it
   * can't be seen (it or what holds it is hidden), and a browser would still make a modal of it that nobody sees and the page
   * can't get past. It is shut again, and nothing was opened.
   */
  show(): boolean | "refused";
  /** In its own place, where it stood when the page opened. The focus stays where it is. */
  unfold(): void;
  /**
   * It begins to close. The page is live again at once and gets the focus back, and what is still seen of the panel is only
   * a picture: it lies above the page, and nothing in it can be pressed or reached.
   */
  leave(): void;
  /** There is nothing left of it to see. */
  end(): void;
}

interface Parts {
  readonly root: HTMLElement;
  readonly opener: HTMLElement | null;
  readonly panel: HTMLDialogElement;
  readonly signal: AbortSignal;
}

interface Asked {
  isOpen(): boolean;
  /** It answers with `leave` and, when the movement is over, with `end`. "call": the browser has closed it. */
  close(reason: Reason | "call"): void;
  /** The browser has opened it, by a button with `command` or a call of its own: call `show`. */
  opened(): void;
  readonly outside: boolean;
  /** What the piece tells the page. From a second one that stands inside this one it goes no further: that one answers for itself. */
  readonly events: readonly string[];
}

/** What opens over the page, or may stand open in it. A press in one is its own affair, and not that of what is around it. */
const PANELS = "dialog, [popover], .xpui-popover__panel";
/** Something to press or to read, where the focus can go on from. */
const PLACES = "button, a[href], input, select, textarea, h1, h2, h3, h4, h5, h6";

/** The second press of a double click on its button lands beside it, and was not meant for it. */
const DOUBLE_MS = 500;

/** A press on something with `data-xpui-close` in this panel, and not in a popover that is open inside it. */
export const isCloser = ({ target }: Event, panel: HTMLElement): boolean => (target as Element).closest("[data-xpui-close]")?.closest(PANELS) === panel;

export function createModal({ root, opener, panel, signal }: Parts, { isOpen, close, opened, outside, events }: Asked): Modal {
  const page = root.ownerDocument.documentElement;
  const view = root.ownerDocument.defaultView!;
  const stands = panel.hasAttribute("open") && !panel.matches(":modal") && root.getAttribute("data-xpui-stands") === "true";
  let where: Modal["where"] = stands ? "place" : undefined;
  let below: readonly Element[] = []; // the dialogs that were open before it
  let trail: readonly Element[] = []; // what it was opened from, and everything around that
  let since = -Infinity; // when it was opened
  let letGo: (() => void) | undefined; // of the page behind it, which stands still meanwhile
  let lost: MutationObserver | undefined; // while it is over the page: hears that it has been moved
  let isLone = false; // opened from nowhere, as by a timer: nothing had the focus, so nothing gets it back
  const modals = (): Element[] => [...root.ownerDocument.querySelectorAll("dialog:modal")];

  /** Another dialog has opened over it, also beside it in the page: it waits there as it is, with what was typed. */
  const isCovered = (): boolean => modals().some((other) => other !== panel && !below.includes(other) && !panel.contains(other));
  const layer = createLayer({ opener: opener ?? undefined, panel, signal }, {
    close: (reason) => {
      if ((reason === "escape" || !isCovered()) && !(reason === "outside" && performance.now() - since < DOUBLE_MS)) close(reason);
    },
    outside,
  });

  const seen = new view.MutationObserver(() => void (panel.open && !isOpen() && !panel.inert && opened()));
  seen.observe(panel, { attributeFilter: ["open"] });
  for (const type of events) panel.addEventListener(type, (event) => event.stopPropagation(), { signal });

  // a page that called `close()` on it, or a second back gesture in a row, which nobody is asked about
  panel.addEventListener("close", () => void (isOpen() && !panel.open && close("call")), { signal });

  // in its own place nobody else listens for this. It hears it last: what is open inside it goes first. While an input method has
  // the key (229: Safari) it is not for us
  view.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !isOpen() || where !== "place" || !event.composedPath().includes(panel) || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    close("escape");
  }, { signal });

  /**
   * Taking a dialog out of the page, or its parent, makes it a plain window: `open` stays, `:modal` goes, and no event says so.
   * A move inside a shadow tree is heard only there, so every tree it stands in, up to the document, is watched.
   */
  function watchModal(): void {
    lost = new view.MutationObserver(() => void (where === "over" && isOpen() && !panel.matches(":modal") && close("call")));
    lost.observe(root.ownerDocument, { childList: true, subtree: true });
    type Tree = Node & { host?: Element };
    for (let tree = root.getRootNode() as Tree; tree.host; tree = tree.host.getRootNode() as Tree) lost.observe(tree, { childList: true, subtree: true });
  }

  function end(): void {
    lost?.disconnect();
    if (panel.hasAttribute("popover")) {
      if (panel.matches(":popover-open")) panel.hidePopover();
      panel.removeAttribute("popover");
    }
    where = undefined;
    if (panel.open) panel.close();
    letGo?.();
    panel.inert = false;
  }

  /** The button has gone, or is off or hidden: the focus goes to what is there now in its place, or around it, or to the top. */
  function land(): void {
    const at = focusedFrom(root);
    if (at && at !== root.ownerDocument.body && !panel.contains(at)) return; // in here it is lost a moment later
    const main = root.ownerDocument.querySelector("main");
    for (const around of [...trail, main, root.ownerDocument.body]) {
      if (!around?.isConnected) continue;
      const place = [...around.querySelectorAll<HTMLElement>(PLACES)].find((one) => !panel.contains(one) && !one.matches(":disabled, [inert], [inert] *") && one.checkVisibility({ visibilityProperty: true }));
      if (!place) continue;
      if (place.tabIndex < 0) {
        place.tabIndex = -1;
        place.addEventListener("blur", () => place.removeAttribute("tabindex"), { once: true });
      }
      return place.focus({ preventScroll: true }); // closing is no reason for the page to jump
    }
  }

  signal.addEventListener("abort", () => {
    seen.disconnect();
    end();
    panel.toggleAttribute("open", root.getAttribute("data-xpui-stands") === "true");
    root.style.removeProperty("height");
  });

  return {
    get where() {
      return where;
    },
    show() {
      if (where) end();
      where = "over";
      since = performance.now();
      below = modals();
      const from = focusedFrom(root);
      isLone = !opener && (!from || from === root.ownerDocument.body);
      trail = upward(from && from !== root.ownerDocument.body && !panel.contains(from) ? from : (opener ?? root)).filter((at) => at.nodeType === 1 && at !== page && at !== root.ownerDocument.body) as Element[];
      letGo = holdPage(panel);
      const wasOpen = panel.open;
      if (!panel.matches(":modal")) {
        panel.removeAttribute("open");
        panel.showModal();
      }
      if (!panel.checkVisibility()) {
        // a browser makes a modal of a hidden dialog all the same, and the page behind it would be dead for nobody to see
        panel.close();
        letGo();
        where = undefined;
        return "refused";
      }
      layer.open();
      watchModal();
      return wasOpen;
    },
    unfold() {
      if (where === "over") end();
      where = "place";
      root.style.removeProperty("height");
      panel.setAttribute("open", "");
      panel.inert = false;
    },
    leave() {
      if (where === "over") {
        lost?.disconnect();
        layer.closed();
        if (panel.open) panel.close();
        letGo?.();
        panel.inert = true;
        if (!isLone) land();
        if (!panel.isConnected) return; // the page has taken it away already
        panel.popover = "manual";
        panel.showPopover();
        return;
      }
      const hadFocus = panel.matches(":focus-within");
      root.style.height = view.getComputedStyle(root).height; // its room stays
      panel.inert = true;
      if (!hadFocus) return;
      opener?.focus();
      trail = [root, ...upward(root.parentNode)].filter((at) => at.nodeType === 1 && at !== page && at !== root.ownerDocument.body) as Element[];
      land();
    },
    end,
  };
}

/** Two copies of one markup have the same ids, whichever of them comes first in the page. Each gets its own as it is mounted. */
export function ownId(part: HTMLElement | null): string {
  if (!part) return "";
  const { id } = part;
  const isTaken = (): boolean => [...(part.getRootNode() as ParentNode).querySelectorAll(`[id="${part.id}"]`)].some((other) => other !== part);
  for (let i = 2; isTaken(); i++) part.id = `${id}-${i}`;
  return part.id;
}

/** Contents that scroll are reached by the keyboard. Those that don't are no stop. */
export function reach(body: HTMLElement, title: string): void {
  const scrolls = body.scrollHeight > body.clientHeight + 1;
  body.toggleAttribute("data-xpui-scrolls", scrolls);
  if (!scrolls) return void ["tabindex", "role", "aria-labelledby"].forEach((name) => body.removeAttribute(name));
  body.tabIndex = 0;
  body.setAttribute("role", "group");
  body.setAttribute("aria-labelledby", title);
}

/**
 * The keyboard of a phone covers the page and does not make it smaller. What is left is told in `--xpui-<name>-above` and
 * `--xpui-<name>-room`, for as long as `signal` lives. With the whole window there, neither is set.
 */
export function fitRoom(panel: HTMLElement, name: string, signal: AbortSignal): void {
  const seen = panel.ownerDocument.defaultView!.visualViewport;
  const fit = (): void => {
    const tall = panel.ownerDocument.documentElement.clientHeight;
    const isWhole = !seen || seen.scale > 1.01 || (seen.offsetTop < 1 && Math.abs(seen.height - tall) < 1);
    const own = panel.offsetWidth / panel.getBoundingClientRect().width || 1; // its own pixels, where a part of the page is zoomed
    for (const [what, value] of [["above", seen?.offsetTop], ["room", seen?.height]] as const) {
      if (isWhole) panel.style.removeProperty(`--xpui-${name}-${what}`);
      else panel.style.setProperty(`--xpui-${name}-${what}`, `${value! * own}px`);
    }
  };
  for (const type of ["resize", "scroll"] as const) seen?.addEventListener(type, fit, { signal });
  fit();
}
