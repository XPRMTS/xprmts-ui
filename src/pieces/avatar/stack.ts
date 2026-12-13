import { putBack } from "../../behaviours/attributes.ts";
import { createLayer } from "../../behaviours/dismiss.ts";
import { createFloating } from "../../behaviours/floating.ts";
import { createSprings } from "../../behaviours/springs.ts";
import type { PieceContext } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

/** How many faces can be seen in a closed stack. The others lie behind the last of them. */
export const STACKED = 4;

/** The greatest height of the open stack. Past it, the list scrolls. */
const HIGHEST = 420;

/** How far a key scrolls the open list, by the height that can be seen of it. */
const KEYS: Readonly<Record<string, (seen: number) => number>> = {
  ArrowDown: () => 40,
  ArrowUp: () => -40,
  PageDown: (seen) => seen * 0.875,
  PageUp: (seen) => seen * -0.875,
  End: () => Infinity,
  Home: () => -Infinity,
};

export interface Stack {
  readonly isOpen: boolean;
  open(): void;
  close(): void;
}

/**
 * A stack of faces that opens over the page. The faces are the same elements in both places, with the lights on them: the list is a
 * popover that is also shown while it is closed, and then it is the stack. As it opens the browser lays it out anew, with everybody in
 * a place of their own, and each face comes there from where it lay. The first one stays where it is.
 */
export function createStack({ root, motion, signal }: Pick<PieceContext<object>, "root" | "motion" | "signal">): Stack | undefined {
  const stack = root.querySelector<HTMLElement>(".xpui-avatar__stack");
  const opener = stack?.querySelector<HTMLElement>(".xpui-avatar__opener");
  const panel = stack?.querySelector<HTMLElement>(".xpui-avatar__people");
  const list = panel?.querySelector<HTMLElement>(".xpui-avatar__list");
  if (!stack || !opener || !panel || !list) return undefined;
  const people = [...panel.querySelectorAll<HTMLElement>(".xpui-avatar__person")];
  const faces = people.map((person) => person.querySelector<HTMLElement>(".xpui-avatar__square")!);

  let isOpen = false;
  let over: AbortController | undefined; // while it lies over the page, also as it closes
  /** From the place of each face to where it lies in the stack, in its own px. */
  const ways = faces.map(() => ({ x: 0, y: 0 }));

  putBack(signal, [[opener, "popovertarget", "aria-expanded"], [list, "tabindex"]]);
  list.tabIndex = -1; // some browsers let Tab stop at what scrolls, and a screen reader is told nothing of the list
  opener.removeAttribute("popovertarget");
  if (panel.matches(":popover-open")) panel.hidePopover(); // pressed before the script came: it begins again as a stack

  /** The ground goes ahead of the faces, so that none of them is ever beside it. */
  const moving = createSprings({ root, motion, signal }, { open: 0, ground: 0 }, ({ open, ground }) => {
    if (!over) return;
    if (!isOpen && open === 0 && ground === 0) return end();
    panel.style.setProperty("--xpui-avatar-open", String(open));
    panel.style.setProperty("--xpui-avatar-grown", String(ground));
  });

  /** Works the ways out, and says how long the longest is. Where the stack lies is counted, because while it is open nothing lies there. */
  function measure(): number {
    const home = stack!.getBoundingClientRect();
    const isFromRight = root.ownerDocument.defaultView!.getComputedStyle(stack!).direction === "rtl";
    const rest = 1 - moving.now.open;
    for (const [i, face] of faces.entries()) {
      const at = face.getBoundingClientRect();
      const scale = at.width / face.offsetWidth || 1;
      const step = (home.width - at.width) / Math.max(1, Math.min(STACKED, faces.length) - 1);
      const along = Math.min(i, STACKED - 1) * step;
      const way = ways[i]!;
      // it may be on its way already, and then it is still that much off its place
      way.x += (isFromRight ? home.right - at.width - along : home.left + along) / scale - at.left / scale - way.x * (1 - rest);
      way.y += (home.top - at.top) / scale - way.y * (1 - rest);
      people[i]!.style.setProperty("--xpui-avatar-x", `${way.x}px`);
      people[i]!.style.setProperty("--xpui-avatar-y", `${way.y}px`);
    }
    panel!.style.setProperty("--xpui-avatar-x", `${ways[0]!.x}px`);
    panel!.style.setProperty("--xpui-avatar-y", `${ways[0]!.y}px`);
    return Math.max(1, ...ways.map(({ x, y }) => Math.hypot(x, y)));
  }

  function end(): void {
    over?.abort(); // out of the top layer, and back in the line it came from
    over = undefined;
    stack!.removeAttribute("data-xpui-over");
    for (const way of ways) way.x = way.y = 0;
    for (const { style } of [panel!, ...people]) for (const name of ["open", "grown", "lit", "x", "y"]) style.removeProperty(`--xpui-avatar-${name}`);
  }

  function open(): void {
    if (isOpen || signal.aborted) return;
    isOpen = true;
    if (!over) {
      over = new AbortController();
      const lit = root.ownerDocument.defaultView!.getComputedStyle(opener!).opacity;
      panel!.style.setProperty("--xpui-avatar-lit", String(parseFloat(lit) || 0));
      stack!.setAttribute("data-xpui-over", "");
      for (const name of ["open", "grown"]) panel!.style.setProperty(`--xpui-avatar-${name}`, "0"); // before it is first painted there
      createFloating({ opener: opener!, panel: panel!, signal: over.signal }, { gap: "--xpui-avatar-over", height: HIGHEST }).show();
    }
    opener!.setAttribute("aria-expanded", "true");
    layer.open();
    const way = measure();
    moving.to({ ground: 1 }, springs.turn, { ground: way });
    moving.to({ open: 1 }, springs.sheet, { open: way });
  }

  function close(): void {
    if (!isOpen) return;
    isOpen = false;
    opener!.setAttribute("aria-expanded", "false");
    layer.closed();
    const way = measure(); // the page may have moved meanwhile
    panel!.style.setProperty("--xpui-avatar-lit", "1"); // at the end the button takes over, and fades by itself
    moving.to({ open: 0, ground: 0 }, springs.turn, { open: way, ground: way });
  }

  const layer = createLayer({ panel, opener, signal }, { close, focus: "opener" });
  // open, it lies over its button, so the next press lands on the list
  for (const on of [opener, panel]) on.addEventListener("click", () => (isOpen ? close() : open()), { signal });
  // a key that is held down would open and close it for as long as it is
  opener.addEventListener("keydown", (event) => void (event.repeat && event.key === "Enter" && event.preventDefault()), { signal });
  // the focus stays at the button, so its keys scroll a long list. At an end they do nothing, or the page would scroll and close it
  let aim = 0;
  opener.addEventListener("keydown", (event) => {
    const most = list.scrollHeight - list.clientHeight;
    const step = KEYS[event.key]?.(list.clientHeight);
    if (!isOpen || step === undefined || most <= 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    aim = Math.max(0, Math.min(most, (event.repeat ? aim : list.scrollTop) + step)); // a key held down goes on from where the last one leads
    list.scrollTo({ top: aim, behavior: motion.reduced ? "instant" : "smooth" });
  }, { signal });
  signal.addEventListener("abort", () => {
    isOpen = false;
    end();
  });

  return {
    get isOpen() {
      return isOpen;
    },
    open,
    close,
  };
}
