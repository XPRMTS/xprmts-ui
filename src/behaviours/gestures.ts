import { pointIn, type Spot } from "./point.ts";

/**
 * One set of gestures, so every picture, row, sheet and list answers the hand the same way.
 *
 * - `onPull(element, signal, pull)`: lean with the hand along one axis, and on the release commit (past `distance`, or with a
 *   flick) or go home. `onSides(element, signal, step)`: a click on the left or right third. `onKeys(element, signal, keys)`:
 *   keys, with the rule of docs/pieces.md that a key held down from before does nothing. `decide` and `lean` are the rules
 *   themselves, for a test or a drawing of your own.
 * - A `Way` is as the screen goes, -1 left or up and 1 right or down, also on a page written from the right: turn it into
 *   "back" and "forward" yourself.
 * - Nothing happens on pointerdown. `end` comes with the release, a step from `onSides` with the click, and the click after a drag
 *   is swallowed. The pointer is held only once the drag is known to be ours, so a button inside keeps its click.
 * - Give the element `touch-action` for its axis: `pan-y` for "x", so a thumb that goes up or down scrolls the page. For "y",
 *   `pan-x`, then `pan-x pan-down` where only a pull down is yours: Safari does not know `pan-down`, and there a push up stays yours.
 *   Once a drag is ours the page does not scroll. While it is, the element has `data-xpui-pulled` (a grabbing cursor).
 *
 * A row that shows its actions, and a list that refreshes when it is pulled at its top:
 *   onPull(row, signal, { axis: "x", ways: () => [-1], distance: () => 80, follow: 1, move: (x) => draw(x), end: (way) => way ? open() : home() });
 *   onPull(list, signal, { axis: "y", ways: () => [1], distance: () => 64, follow: 1, can: (way) => way === 1 && list.scrollTop === 0, move, end });
 */

export type Way = -1 | 1;

/** A hand that has moved less than this, in the element's own px, has not dragged: its click is a tap. */
export const SLOP = 6;
/** Let go this fast, in px a millisecond, a pull commits after only `NUDGE` px. */
export const FLICK = 0.45;
const NUDGE = 12;
/** The speed at the release is that of the last this many ms, and none if the hand rested this long before it let go. */
const RECENT_MS = 100;
const RESTED_MS = 50;
/** Past the distance it gives half as much at first, against a way that can't commit a fifth, and ever less. */
const BEYOND = 0.5;
const STIFF = 0.2;
/** A click this soon after a drag belongs to the drag. */
const AFTER_MS = 400;

/** The distance when none is given: a third of the size along the axis, and never more than 120px. */
export const distanceFor = (size: number): number => Math.min(size / 3, 120);

/** What a release does: the way it commits, or 0 to go home. Thrown back against itself, it goes home. */
export function decide(travel: number, speed: number, distance: number, ways: readonly Way[]): Way | 0 {
  const way: Way = travel < 0 ? -1 : 1;
  if (travel === 0 || !ways.includes(way) || speed * way <= -FLICK) return 0;
  return Math.abs(travel) >= distance || (speed * way >= FLICK && Math.abs(travel) >= NUDGE) ? way : 0;
}

/** A band that gives `give` at first and never reaches `room`. */
const band = (past: number, room: number, give: number): number => room * (1 - 1 / ((past * give) / Math.max(1, room) + 1));

/** How far it leans: `follow` of the hand in a way that can commit, up to the distance and less after it; a stiff band in any other. */
export function lean(travel: number, distance: number, follow: number, isFree: boolean): number {
  const along = Math.abs(travel) * follow;
  const leaned = !isFree ? band(Math.abs(travel), distance, STIFF) : along <= distance ? along : distance + band(along - distance, distance, BEYOND);
  return Math.sign(travel) * leaned;
}

export interface Pull {
  /** "x" sideways, "y" up and down. A drag along the other one moves nothing. */
  readonly axis: "x" | "y";
  /** The ways that can commit now. Asked at every move and at the release. */
  ways(): readonly Way[];
  /** How far a release has to have come to commit, in px; it leans freely up to there. `distanceFor(size)` if not given. */
  distance?(size: number): number;
  /** How much of the hand's travel it follows: 1 is with the hand. 0.6 if not given. */
  readonly follow?: number;
  /** Where the hand is measured: an element that stays put while this one moves, as the stage under a sheet. The element if not given. */
  readonly within?: HTMLElement;
  /** Less movement is asked for: then `move` is never called, and the release still decides. */
  reduced?(): boolean;
  /** Asked once a drag is known to go along the axis, with the way it set off. `false` leaves it to the page. */
  can?(way: Way): boolean;
  /** How far it leans now, in the element's own px (through `pointIn`, so a scaled page is right), on every move. */
  move?(lean: number, size: number): void;
  /** Let go: the way it commits or 0 to go home, the speed it was let go with (px a millisecond, + right or down), and its size. */
  end(way: Way | 0, speed: number, size: number): void;
}

interface Hand {
  readonly id: number;
  readonly from: Spot;
  readonly size: number;
  /** Positions along the axis, newest last: the last `RECENT_MS`, and one more. */
  readonly seen: { t: number; at: number }[];
  is: "maybe" | "ours" | "theirs";
  /** Travel when it became ours: it leans from there, so nothing jumps. */
  start: number;
  /** When it last moved along the axis. */
  movedAt: number;
  /** Ends what listens for this hand on the page. */
  readonly life: AbortController;
}

/**
 * A pull along one axis. Its own listeners, from the first move: a browser decides on the first moves whether a finger scrolls,
 * and a pull at the top of a list has to be ours before that.
 */
export function onPull(element: HTMLElement, signal: AbortSignal, pull: Pull): void {
  const page = element.ownerDocument;
  const still = pull.within ?? element;
  const along = (spot: Spot): number => (pull.axis === "x" ? spot.x : spot.y);
  const across = (spot: Spot): number => (pull.axis === "x" ? spot.y : spot.x);
  let hand: Hand | undefined;
  let draggedAt = -Infinity;

  function note(its: Hand, at: PointerEvent): { travel: number; cross: number } {
    const spot = pointIn(still, at);
    if (its.seen.at(-1)!.at !== along(spot)) its.movedAt = at.timeStamp;
    its.seen.push({ t: at.timeStamp, at: along(spot) });
    while (its.seen.length > 2 && at.timeStamp - its.seen[1]!.t > RECENT_MS) its.seen.shift();
    return { travel: along(spot) - along(its.from), cross: across(spot) - across(its.from) };
  }
  /** Ours or theirs, once it has gone far enough to say. Ours holds the pointer from here on. */
  function judge(its: Hand, travel: number, cross: number, isDown = true): void {
    if (its.is !== "maybe" || Math.max(Math.abs(travel), Math.abs(cross)) < SLOP) return;
    const isOurs = Math.abs(travel) >= Math.abs(cross) && (pull.can?.(travel < 0 ? -1 : 1) ?? true);
    its.is = isOurs ? "ours" : "theirs";
    its.start = travel;
    if (!isOurs) return;
    element.setAttribute("data-xpui-pulled", "");
    if (isDown && element.isConnected) element.setPointerCapture?.(its.id);
  }
  const distanceOf = (size: number): number => pull.distance?.(size) ?? distanceFor(size);

  /** Let go with `at`, or lost without: home. */
  function finish(at: PointerEvent | undefined): void {
    const its = hand;
    hand = undefined;
    if (!its) return;
    its.life.abort();
    const { travel, cross } = at ? note(its, at) : { travel: 0, cross: 0 };
    if (its.is !== "maybe" || Math.max(Math.abs(travel), Math.abs(cross)) >= SLOP) draggedAt = at ? at.timeStamp : -Infinity;
    judge(its, travel, cross, false); // a flick too quick to be told about
    element.removeAttribute("data-xpui-pulled");
    if (its.is !== "ours") return;
    const last = its.seen.at(-1)!;
    const first = its.seen.find(({ t }) => last.t - t <= RECENT_MS && t < last.t) ?? its.seen.at(-2) ?? last;
    // lost, it was let go of by nobody: no speed
    const speed = at && last.t > first.t && last.t - its.movedAt < RESTED_MS ? (last.at - first.at) / (last.t - first.t) : 0;
    // taken out of the page under the hand: nothing it says counts
    const way = at && element.isConnected ? decide(travel, speed, distanceOf(its.size), pull.ways()) : 0;
    pull.end(way, speed, its.size);
  }

  function moved(event: PointerEvent): void {
    const its = hand;
    if (event.pointerId !== its?.id) return;
    if (event.pointerType === "mouse" && !(event.buttons & 1)) return finish(undefined); // it came up where nobody heard it
    const { travel, cross } = note(its, event);
    judge(its, travel, cross);
    if (its.is !== "ours" || pull.reduced?.()) return;
    const now = travel - its.start;
    pull.move?.(lean(now, distanceOf(its.size), pull.follow ?? 0.6, pull.ways().includes(now < 0 ? -1 : 1)), its.size);
  }

  element.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    finish(undefined); // one that was never let go of, as far as anyone heard
    const from = pointIn(still, event);
    const { width, height } = pointIn(element, event);
    const life = new AbortController();
    hand = { id: event.pointerId, from, size: pull.axis === "x" ? width : height, seen: [{ t: event.timeStamp, at: along(from) }], is: "maybe", start: 0, movedAt: event.timeStamp, life };
    const only = { signal: life.signal, capture: true }; // and the piece's end ends this life too
    page.addEventListener("pointermove", moved, only);
    page.addEventListener("pointerup", (up) => up.pointerId === hand?.id && finish(up), only);
    page.addEventListener("pointercancel", (cancel) => cancel.pointerId === hand?.id && finish(undefined), only);
    // taken out of the page, or the browser took the pointer back. Not the hold a finger has on what it touched first, which
    // goes when the element takes it over
    element.addEventListener("lostpointercapture", (lost) => lost.target === element && lost.pointerId === hand?.id && finish(undefined), only);
  }, { signal });
  // from here on the browser carries it as a link or a picture, and WebKit sends no end of the pointer at all
  element.addEventListener("dragstart", () => finish(undefined), { signal });
  // once a drag is ours the page does not scroll, also where a browser reads `touch-action` late
  element.addEventListener("touchmove", (event) => hand?.is === "ours" && event.cancelable && event.preventDefault(), { signal, passive: false });
  element.addEventListener("click", (event) => {
    if (event.timeStamp - draggedAt > AFTER_MS) return;
    draggedAt = -Infinity;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, { signal, capture: true });
  signal.addEventListener("abort", () => {
    hand?.life.abort();
    hand = undefined;
    element.removeAttribute("data-xpui-pulled");
  });
}

/** A tap on the left or right third of the element: its way, from its click, so also where WebKit left out the press. */
export function onSides(element: HTMLElement, signal: AbortSignal, step: (way: Way) => void): void {
  element.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.detail === 0 || (event.target as Element).closest("a, button, input, select, textarea, label")) return;
    const { x, width } = pointIn(element, event);
    if (x < width / 3) step(-1);
    else if (x > (width * 2) / 3) step(1);
  }, { signal });
}

/**
 * Keys on an element: what each one does, `true` if it did something, and then the key is taken. A key held down from before
 * the focus came here does nothing; its own repeats go on, as on a slider.
 */
export function onKeys(element: HTMLElement, signal: AbortSignal, keys: Readonly<Record<string, () => boolean>>): void {
  let held: string | undefined;
  element.addEventListener("keydown", (event) => {
    const act = keys[event.key];
    if (!act || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.repeat && held !== event.key) return;
    held = event.key;
    if (act()) event.preventDefault();
  }, { signal });
  element.ownerDocument.addEventListener("keyup", ({ key }) => key === held && (held = undefined), { signal, capture: true });
  element.addEventListener("focusout", () => (held = undefined), { signal });
}
