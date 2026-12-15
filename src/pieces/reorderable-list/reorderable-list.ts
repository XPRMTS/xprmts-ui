import { announce, prepareAnnounce } from "../../behaviours/announce.ts";
import { onReset } from "../../behaviours/form-reset.ts";
import { pointIn } from "../../behaviours/point.ts";
import { animateSpring, createMount, everyFrame } from "../../core/runtime/index.ts";
import type { SpringState } from "../../core/spring.ts";
import { springs } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";
import { edgeSpeed, reach, shifts, slotAt, travel } from "./order.ts";

export const defaults = {};

/** On the list, once a row has been put somewhere else: `detail.order` is the values of the rows as they stand now, `from` and `to` the row's place before and after, from 0. */
export const CHANGE = "xpui-reorderable-list-change";

const ROW = ".xpui-reorderable-list__row";
const TITLE = ".xpui-reorderable-list__title";
const TOP = ".xpui-reorderable-list__top";
/** A press on one of these is the visitor's own: it never takes the row. */
const OWN = 'button, a[href], input:not([type="hidden"]), select, textarea, label, summary, [contenteditable]';
/** Where a drag may begin although it is on something inside the row: the row is taken, and the press is not one. */
const DRAGGABLE_FROM = "button, a[href]";
const HIDDEN = 'input[type="hidden"]';
const HELP = "Space picks it up, the arrow keys move it, Space drops it, Escape puts it back.";

/** A finger has to rest this long before the row is its, and move less than this meanwhile: otherwise it was scrolling. */
const HOLD_MS = 260;
const SLIP_PX = 9;

const Y = "--xpui-reorderable-list-y";
const SHIFT = "--xpui-reorderable-list-shift";
const SLOT = ["--xpui-reorderable-list-slot-top", "--xpui-reorderable-list-slot-left", "--xpui-reorderable-list-slot-width", "--xpui-reorderable-list-slot-height"] as const;

interface Hand {
  readonly id: number;
  readonly startY: number;
  /** How far the page or the box around the list had scrolled when it was taken. */
  readonly scrolled: number;
  y: number;
  /** The last few places and times of the pointer: the speed it is let go at. */
  readonly moves: { readonly at: number; readonly y: number }[];
}

interface Scroller {
  top(): number;
  by(pixels: number): void;
  /** The edges of what shows, in the page's pixels. */
  span(): readonly [number, number];
}

type By = "hand" | "key" | "code";

interface Lift {
  readonly row: HTMLElement;
  readonly all: readonly HTMLElement[];
  readonly from: number;
  readonly heights: readonly number[];
  /** Where the row lies, from the top of the list. */
  readonly home: number;
  readonly by: By;
  readonly scroller: Scroller;
  hand: Hand | undefined;
  /** Where it would land now, among the others. */
  slot: number;
  /** How far it stands from where it lay. */
  y: number;
  released: boolean;
  run: { stop(): SpringState } | undefined;
}

const clamp = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

/** What scrolls under the list: the nearest box around it that does, else the page. */
function scrollerOf(root: HTMLElement): Scroller {
  const view = root.ownerDocument.defaultView;
  for (let at = root.parentElement; at && view; at = at.parentElement) {
    if (/auto|scroll/.test(view.getComputedStyle(at).overflowY) && at.scrollHeight > at.clientHeight) {
      const box = at;
      return {
        top: () => box.scrollTop,
        by: (pixels) => void (box.scrollTop += pixels),
        span: () => [box.getBoundingClientRect().top, box.getBoundingClientRect().bottom],
      };
    }
  }
  return { top: () => view?.scrollY ?? 0, by: (pixels) => view?.scrollBy(0, pixels), span: () => [0, view?.innerHeight ?? 0] };
}

/** Pixels a second at the end of a pull, from the last few places of the pointer. */
function speedOf({ moves }: Hand): number {
  const last = moves.at(-1);
  const first = last && moves.find(({ at }) => last.at - at < 90);
  if (!last || !first || last.at - first.at < 8 || performance.now() - last.at > 80) return 0;
  return clamp(((last.y - first.y) / (last.at - first.at)) * 1000, -4000, 4000);
}

/**
 * A list whose rows can be put in another order, by the hand, a finger or the keyboard. The row that is lifted follows the hand;
 * the rows it passes part by exactly its height, and the opening is where it will land. The rows themselves change places
 * only when it has landed, so a form sends the order the list shows.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const rows = (): HTMLElement[] => Array.from(root.querySelectorAll<HTMLElement>(ROW));
  const initial = rows();
  const titleOf = (row: HTMLElement): string => row.querySelector(TITLE)?.textContent?.trim() || row.textContent?.trim() || "Row";
  const valueOf = (row: HTMLElement): string => row.querySelector<HTMLInputElement>(HIDDEN)?.value ?? titleOf(row);
  const order = (): string[] => rows().map(valueOf);
  const heightOf = (row: HTMLElement): number => pointIn(row, { clientX: 0, clientY: 0 }).height;
  const say = (words: string): void => announce(root, words);
  const place = (row: HTMLElement, slot: number, of: number): string => `${titleOf(row)}, position ${slot + 1} of ${of}`;

  let lift: Lift | undefined;
  /** A press that may become a lift: a finger that rests, or a pointer that went down on a button and moves (`timer` is left out for that one). */
  let waiting: { readonly row: HTMLElement; readonly id: number; readonly x: number; readonly y: number; now: number; readonly timer: ReturnType<typeof setTimeout> | undefined } | undefined;

  prepareAnnounce({ root, signal });
  mountButtons(root, signal);

  /** One stop for the keyboard, in the row it was last in. The buttons inside rows stay stops of their own. */
  function rove(row: HTMLElement): void {
    for (const each of rows()) each.tabIndex = each === row ? 0 : -1;
  }
  initial.forEach((row, i) => {
    row.tabIndex = i === 0 ? 0 : -1;
    row.setAttribute("aria-roledescription", "reorderable item");
    row.setAttribute("aria-description", HELP);
  });

  function setY(l: Lift, y: number): void {
    if (lift !== l) return;
    l.y = y;
    l.row.style.setProperty(Y, `${y}px`);
  }

  /** The others make way, and the opening goes to `slot`. */
  function aim(slot: number): void {
    const l = lift;
    if (!l || slot === l.slot) return;
    l.slot = slot;
    const moves = shifts(l.heights, l.from, slot);
    l.all.forEach((row, i) => {
      if (i !== l.from) row.style.setProperty(SHIFT, `${moves[i] ?? 0}px`);
    });
    root.style.setProperty(SLOT[0], `${l.home + travel(l.heights, l.from, slot)}px`);
  }

  /** Sends the lifted row on a spring to `to`, from where it is, at the speed it has. */
  function slide(to: number, speed?: number): void {
    const l = lift;
    if (!l) return;
    const was = l.run?.stop();
    l.run = undefined;
    if (motion.reduced) {
      setY(l, to);
      if (l.released) land();
      return;
    }
    l.run = animateSpring(springs.settle, {
      from: l.y,
      to,
      velocity: speed ?? was?.velocity ?? 0,
      px: 1,
      signal,
      onFrame: (y) => setY(l, y),
      onRest: () => void (lift === l && l.released && land()),
    });
  }

  /** The focus goes back to where it was. A button that is at the top now has gone: then its row has the focus. */
  function refocus(to: HTMLElement | null | undefined): void {
    const row = to?.closest(TOP) && to.closest<HTMLElement>(ROW);
    (row && row === rows()[0] ? row : to)?.focus({ preventScroll: true });
  }

  /** The row is where it lies, so the rows take their new order, and nothing may move while they do. */
  function land(): void {
    const l = lift;
    if (!l) return;
    lift = undefined;
    l.run?.stop();
    const others = l.all.filter((row) => row !== l.row);
    const focused = l.row.matches(":focus") ? l.row : l.row.querySelector<HTMLElement>(":focus");
    root.setAttribute("data-xpui-settling", "");
    if (l.slot !== l.from) {
      const before = others[l.slot - 1];
      l.row.remove(); // out first, so that where `before` stands is counted without it
      if (before) before.after(l.row);
      else root.prepend(l.row);
    }
    for (const row of l.all) {
      row.style.removeProperty(SHIFT);
      row.removeAttribute("data-xpui-lifted");
      row.removeAttribute("data-xpui-landing");
    }
    l.row.style.removeProperty(Y);
    root.removeAttribute("data-xpui-lifting");
    for (const name of SLOT) root.style.removeProperty(name);
    void root.offsetWidth;
    root.removeAttribute("data-xpui-settling");
    refocus(focused);
    if (l.slot !== l.from) root.dispatchEvent(new CustomEvent(CHANGE, { bubbles: true, detail: { from: l.from, to: l.slot, order: order() } }));
  }

  /** It is let go, or put back where it came from: it travels to its opening. */
  function release(back: boolean): void {
    const l = lift;
    if (!l || l.released) return;
    l.released = true;
    const speed = l.hand ? speedOf(l.hand) : undefined;
    l.hand = undefined;
    if (back) aim(l.from);
    l.row.removeAttribute("data-xpui-lifted");
    l.row.setAttribute("data-xpui-landing", "");
    if (l.by === "key" || (l.by === "hand" && l.slot !== l.from)) {
      say(back ? `${titleOf(l.row)}, put back. ${place(l.row, l.from, l.all.length)}.` : `${titleOf(l.row)}, dropped. ${place(l.row, l.slot, l.all.length)}.`);
    }
    slide(travel(l.heights, l.from, l.slot), speed);
  }

  /** Takes the row. The pointer, if there is one, is `{ id, y }`. */
  function begin(row: HTMLElement, by: By, pointer?: { readonly id: number; readonly y: number }): Lift | undefined {
    if (lift) land(); // one that is still on its way is there now
    const all = rows();
    const from = all.indexOf(row);
    if (from < 0) return undefined;
    const scroller = scrollerOf(root);
    const heights = all.map(heightOf);
    const made: Lift = {
      row,
      all,
      from,
      heights,
      home: row.offsetTop,
      by,
      scroller,
      hand: pointer && { id: pointer.id, startY: pointer.y, scrolled: scroller.top(), y: pointer.y, moves: [] },
      slot: from,
      y: 0,
      released: false,
      run: undefined,
    };
    lift = made;
    // the opening is where the row lies, and only then may it move
    root.style.setProperty(SLOT[0], `${made.home}px`);
    root.style.setProperty(SLOT[1], `${row.offsetLeft}px`);
    root.style.setProperty(SLOT[2], `${row.offsetWidth}px`);
    root.style.setProperty(SLOT[3], `${heights[from] ?? 0}px`);
    row.style.setProperty(Y, "0px");
    void root.offsetWidth;
    root.setAttribute("data-xpui-lifting", "");
    row.setAttribute("data-xpui-lifted", "");
    if (made.hand) {
      // near the edge of what shows, the page scrolls under the held row
      everyFrame((seconds) => {
        if (lift !== made || made.released) return false;
        const [low, high] = made.scroller.span();
        let speed = made.hand ? edgeSpeed(made.hand.y, low, high) : 0;
        // the row stands at the end of the list: the page does not run on without it, and the list does not leave the screen
        if (speed !== 0 && made.hand) {
          const { least, most } = reach(made.heights, made.from);
          const wanted = made.hand.y - made.hand.startY + (made.scroller.top() - made.hand.scrolled);
          if ((speed > 0 && wanted >= most) || (speed < 0 && wanted <= least)) speed = 0;
        }
        const before = made.scroller.top();
        if (speed !== 0) made.scroller.by(speed * seconds);
        if (made.scroller.top() !== before) follow();
        return true;
      }, signal);
    }
    return made;
  }

  /** The row goes where the hand is, from the first pixel, and the opening goes where it would land. */
  function follow(): void {
    const l = lift;
    const hand = l?.hand;
    if (!l || !hand) return;
    const { least, most } = reach(l.heights, l.from);
    const y = clamp(hand.y - hand.startY + (l.scroller.top() - hand.scrolled), least, most);
    setY(l, y);
    const above = l.heights.slice(0, l.from).reduce((total, height) => total + height, 0);
    aim(slotAt(l.heights, l.from, above + y + (l.heights[l.from] ?? 0) / 2));
  }

  function giveUp(): void {
    clearTimeout(waiting?.timer);
    waiting = undefined;
  }

  root.addEventListener(
    "pointerdown",
    (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      const target = event.target as Element | null;
      const row = target?.closest<HTMLElement>(ROW);
      if (!row || row.parentNode !== root) return;
      const own = target?.closest(OWN);
      const inside = own && own !== row && row.contains(own);
      // a press on a button is a press on that button, and so is a finger's. A pointer that goes on to drag from one takes the row
      if (inside && (event.pointerType === "touch" || !own.matches(DRAGGABLE_FROM))) return;
      giveUp();
      if (lift && !lift.released && !lift.hand) release(false); // one that was lifted by key is let go
      if (lift && !lift.released) return;
      const { pointerId: id, clientX: x, clientY: y } = event;
      const grab = (at: number): void => {
        waiting = undefined;
        if (!begin(row, "hand", { id, y: at })) return;
        try {
          row.setPointerCapture(id);
        } catch {
          // a pointer that is already gone has nothing to follow
        }
        row.focus({ preventScroll: true });
        rove(row);
      };
      if (inside) {
        waiting = { row, id, x, y, now: y, timer: undefined };
        return;
      }
      if (event.pointerType !== "touch") return grab(y);
      // a finger may be about to scroll the page: the row is its once it has rested
      waiting = { row, id, x, y, now: y, timer: setTimeout(() => waiting && grab(waiting.now), HOLD_MS) };
    },
    { signal },
  );
  root.addEventListener(
    "pointermove",
    (event) => {
      if (waiting && waiting.id === event.pointerId) {
        const away = Math.hypot(event.clientX - waiting.x, event.clientY - waiting.y);
        if (waiting.timer === undefined) {
          // from a button: once it is a drag the row is taken where the press was, and goes on from there
          if (away <= SLIP_PX) return;
          const { row, id, y } = waiting;
          giveUp();
          if (!begin(row, "hand", { id, y })) return;
          try {
            row.setPointerCapture(id);
          } catch {
            // a pointer that is already gone has nothing to follow
          }
          row.focus({ preventScroll: true });
          rove(row);
        } else if (away > SLIP_PX) giveUp();
        else waiting.now = event.clientY;
        if (!waiting) {
          const hand = lift?.hand;
          if (hand) {
            hand.y = event.clientY;
            follow();
          }
        }
        return;
      }
      const hand = lift?.hand;
      if (!hand || hand.id !== event.pointerId) return;
      hand.y = event.clientY;
      hand.moves.push({ at: event.timeStamp, y: event.clientY });
      if (hand.moves.length > 12) hand.moves.shift();
      follow();
    },
    { signal },
  );
  for (const end of ["pointerup", "pointercancel"] as const) {
    root.addEventListener(
      end,
      (event) => {
        if (waiting && waiting.id === event.pointerId) return giveUp();
        const hand = lift?.hand;
        if (!hand || hand.id !== event.pointerId) return;
        if (end === "pointerup") hand.y = event.clientY;
        follow();
        release(end === "pointercancel");
      },
      { signal },
    );
  }
  // a capture that is lost without an end: the row is let go where it is
  root.addEventListener("lostpointercapture", (event) => void (lift?.hand?.id === event.pointerId && release(false)), { signal });
  // a finger that has taken a row must not scroll the page with it
  root.addEventListener("touchmove", (event) => void (lift?.hand && !lift.released && event.cancelable && event.preventDefault()), { passive: false, signal });
  root.addEventListener("contextmenu", (event) => void ((waiting || lift?.hand) && event.preventDefault()), { signal });
  root.addEventListener("dragstart", (event) => event.preventDefault(), { signal });

  root.addEventListener("focusin", (event) => {
    const row = (event.target as Element).closest<HTMLElement>(ROW);
    if (row && row.parentNode === root) rove(row);
  }, { signal });
  root.addEventListener("focusout", (event) => void (lift && !lift.released && !lift.hand && lift.row === event.target && release(false)), { signal });

  /** Moves the lifted row to a place, and says where it stands. */
  function carry(slot: number): void {
    const l = lift;
    if (!l || slot === l.slot) return;
    aim(slot);
    slide(travel(l.heights, l.from, slot));
    say(`${place(l.row, slot, l.all.length)}.`);
  }

  root.addEventListener(
    "keydown",
    (event) => {
      const row = event.target as HTMLElement;
      if (row.parentNode !== root || !row.matches(ROW) || event.altKey || event.ctrlKey || event.metaKey) return;
      const { key } = event;
      const l = lift && !lift.released ? lift : undefined;
      if (!l) {
        const all = rows();
        const at = all.indexOf(row);
        if (key === " ") {
          event.preventDefault();
          if (!event.repeat && begin(row, "key")) say(`${titleOf(row)}, picked up. ${place(row, at, all.length)}.`);
          return;
        }
        const to = key === "ArrowUp" ? at - 1 : key === "ArrowDown" ? at + 1 : key === "Home" ? 0 : key === "End" ? all.length - 1 : undefined;
        if (to === undefined) return;
        event.preventDefault();
        all[clamp(to, 0, all.length - 1)]?.focus();
        return;
      }
      if (l.row !== row) return;
      const last = l.all.length - 1;
      if (key === "ArrowUp" || key === "ArrowDown" || key === "Home" || key === "End") {
        event.preventDefault();
        carry(clamp(key === "ArrowUp" ? l.slot - 1 : key === "ArrowDown" ? l.slot + 1 : key === "Home" ? 0 : last, 0, last));
      } else if (key === " " || key === "Enter") {
        event.preventDefault();
        if (!event.repeat) release(false);
      } else if (key === "Escape") {
        event.preventDefault();
        event.stopPropagation(); // a dialog around the list stays open: this was only the row
        release(true);
      }
    },
    { signal },
  );

  /** The button in a row: it goes to the top, the way it would by hand. */
  function toTop(row: HTMLElement): void {
    if (lift && !lift.released) return;
    const all = rows();
    const at = all.indexOf(row);
    if (at < 0) return;
    if (at === 0) return say(`${place(row, 0, all.length)}, already at the top.`);
    if (!begin(row, "code")) return;
    aim(0);
    release(false);
    say(`${titleOf(row)}, moved to the top. ${place(row, 0, all.length)}.`);
  }
  root.addEventListener("click", ({ target }) => {
    const button = (target as Element).closest(TOP);
    const row = button?.closest<HTMLElement>(ROW);
    if (row && row.parentNode === root) toTop(row);
  }, { signal });

  /** Back to the order it was mounted in, at once. */
  function reset(): void {
    giveUp();
    if (lift) {
      lift.slot = lift.from;
      land();
    }
    const now = rows();
    if (initial.every((row, i) => now[i] === row)) return;
    const focused = root.querySelector<HTMLElement>(":focus");
    for (const row of initial) root.append(row);
    refocus(focused);
    // no single row has moved: whoever shows the order must be told it is back
    root.dispatchEvent(new CustomEvent(CHANGE, { bubbles: true, detail: { from: -1, to: -1, order: order() } }));
  }
  onReset(root, signal, () => Array.from(root.querySelectorAll<HTMLInputElement>(HIDDEN)), reset);
  signal.addEventListener("abort", () => {
    giveUp();
    if (lift) {
      lift.slot = lift.from;
      land();
    }
    for (const row of initial) for (const name of ["tabindex", "aria-roledescription", "aria-description"]) row.removeAttribute(name);
  });

  return {
    /** The values of the rows in the order they stand. */
    order,
    /** Puts the row at `from` in the place `to`, with the same movement as by hand. It says nothing to a screen reader. */
    move(from: number, to: number): void {
      if (lift && !lift.released) return;
      const row = rows()[from];
      if (!row || !begin(row, "code")) return;
      aim(clamp(to, 0, rows().length - 1));
      release(false);
    },
    reset,
  };
});
