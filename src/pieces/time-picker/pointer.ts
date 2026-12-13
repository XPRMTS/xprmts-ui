import { pointIn } from "../../behaviours/point.ts";
import { FINGER_MS, SEEN_MS } from "../../behaviours/touch.ts";
import { hourName, wordsOf } from "./clock.ts";
import { landing, type Drawing } from "./drawing.ts";
import type { Parts } from "./parts.ts";
import type { Under } from "./row.ts";
import type { Rules, State } from "./state.ts";

interface Hands {
  readonly root: HTMLElement;
  readonly signal: AbortSignal;
  readonly parts: Pick<Parts, "row" | "open" | "halves" | "am" | "clear" | "figure" | "slider">;
  readonly state: State;
  readonly drawing: Drawing;
  readonly rules: () => Rules;
  readonly hint: string;
  /** Begins typing. */
  type(): void;
}

interface Press {
  readonly id: number;
  readonly on: Under;
  readonly isThumb: boolean;
  /** A finger, or a pen or mouse where the page knows no hover: nothing small is seen before its first touch. */
  readonly isSudden: boolean;
  /** It came to something that was still out of sight. It brings it there, and presses nothing. */
  readonly isFirst: boolean;
  /** Where it went down, in the row's own pixels. */
  readonly x: number;
  readonly y: number;
  readonly since: number;
  /** What a slide along the minutes counts from. */
  time: number | undefined;
  isSliding: boolean;
  /** The time a slide along the hours has come to at a place. */
  at?: (x: number) => number;
  /** The hour a thumb that rests would take. */
  aim?: number | undefined;
}

/** This far it is still a press: across, and up or down. */
const STILL = { across: 4, down: 10 };
/** Out of nothing it takes more, so that a press that slips is no time. */
const PULL = 8;
/** A click this long after a press is one that came without. */
const BESIDE_MS = 700;

/**
 * Mouse, pen and finger on the row. A mouse takes an hour when it goes down and can slide on. A finger sees it named first
 * and takes it when it lets go or slides on. am, pm and typing wait for the click.
 */
export function onHands({ root, signal, parts: { row, open, halves, am, clear, figure, slider }, state, drawing, rules, hint, type }: Hands): void {
  let press: Press | undefined;
  let over: { readonly on: Under; readonly isDone: boolean; readonly at: number } | undefined; // the press that the next click belongs to
  let coming: ReturnType<typeof setTimeout> | undefined; // a finger went down, and may be about to scroll
  let closing: ReturnType<typeof setTimeout> | undefined; // a short tap is over, and still seen

  const spotOf = (event: PointerEvent | MouseEvent): { x: number; y: number } => pointIn(row, event);
  const hours = (): readonly [number, number] => [Math.floor(rules().limits.from / 60), Math.floor(rules().limits.last / 60)];
  const within = (hour: number): number => Math.min(hours()[1], Math.max(hours()[0], hour));
  const wordsNow = (): string => (state.time === undefined ? hint : wordsOf(state.time, rules().clock));

  /** A finger is over an hour: the row opens there, and its name stands above. On the open place it would change nothing. */
  function aim(its: Press, x: number): void {
    const on = drawing.under({ x, y: 0 });
    its.aim = on?.on === "hour" ? on.hour : undefined;
    if (its.aim === undefined) {
      drawing.part();
      return drawing.above(wordsNow(), x);
    }
    const hour = within(its.aim); // outside the limits it sees what it will get, and is told why when it has it
    drawing.part(hour);
    drawing.above(hourName(hour, rules().clock), x);
  }

  function close(): void {
    clearTimeout(closing);
    closing = undefined;
    drawing.above();
    drawing.part();
  }

  /** Minutes, am, pm and Clear are there for whoever comes near. A finger has no near, and a pen on a tablet has none either, so they come with the first touch. */
  const areThere = (): boolean => state.isTyping || root.hasAttribute("data-xpui-touched") || (root.matches(":focus-within") && !root.hasAttribute("data-xpui-by"));

  row.addEventListener("pointerdown", (event) => {
    if (press?.id === event.pointerId) lose(event);
    if (!event.isPrimary || event.button !== 0 || press || rules().isLocked) return;
    const spot = spotOf(event);
    const on = drawing.under(spot);
    over = undefined;
    if (!on || (state.isTyping && on.on === "figure")) return; // the caret is the browser's
    const isThumb = event.pointerType === "touch";
    const isSudden = isThumb || row.ownerDocument.defaultView!.matchMedia("(hover: none)").matches;
    const isFirst = isSudden && (on.on === "minute" || on.on === "half" || on.on === "clear") && !areThere();
    root.setAttribute("data-xpui-by", "pointer");
    drawing.point();
    drawing.pointMinute();
    const its: Press = { id: event.pointerId, on: isFirst ? { on: "figure" } : on, isThumb, isSudden, isFirst, ...spot, since: event.timeStamp, time: state.time, isSliding: false };
    press = its;
    row.setPointerCapture(event.pointerId);
    if (its.isThumb) {
      if (closing !== undefined) close();
      if (on.on === "hour") coming = setTimeout(aim, FINGER_MS, its, spot.x);
      return;
    }
    if (isFirst || (on.on !== "hour" && on.on !== "minute")) return;
    state.begin();
    if (on.on === "hour") state.pickHour(on.hour);
    else state.pickMinute(on.minute);
    its.time = state.time;
  }, { signal });

  row.addEventListener("pointermove", (event) => {
    const spot = spotOf(event);
    if (press && !press.isThumb && event.buttons === 0) lose(event); // it came up somewhere else
    if (!press) {
      if (event.pointerType !== "touch") look(drawing.under(spot));
      return;
    }
    if (event.pointerId !== press.id || rules().isLocked) return;
    const its = press;
    const dx = spot.x - its.x;
    const isHour = its.isThumb && its.on.on === "hour";
    if (!its.isSliding) {
      if (Math.abs(dx) < (its.time === undefined && !isHour ? PULL : STILL.across)) return;
      if (its.isThumb && Math.abs(spot.y - its.y) > Math.abs(dx)) return; // more up or down than across: the page scrolls
      its.isSliding = true;
      clearTimeout(coming);
      root.setAttribute("data-xpui-sliding", its.on.on === "minute" ? "minutes" : "hours"); // the minutes stay only for whoever slides along them
      state.begin();
      if (its.isThumb && its.on.on === "hour") {
        drawing.part();
        state.pickHour(its.on.hour);
      }
      if (its.on.on !== "minute") its.at = drawing.grip(its.x, state.time);
    }
    if (!state.isSliding) return; // the page has set a time under the hand
    if (its.on.on === "minute") state.slideTo((its.time ?? 0) + (dx / drawing.hour) * 60);
    else if (its.at) {
      const time = its.at(spot.x);
      state.slideTo(time);
      const { from, last } = rules().limits;
      drawing.hold(Math.min(23, Math.min(last, Math.max(from, time)) / 60));
    }
    if (its.isThumb) drawing.above(wordsNow(), spot.x);
  }, { signal });

  /** Let go, scrolled away, or lost: the page has moved the piece while the button was down, and it comes up elsewhere. */
  const end = (how: "up" | "cancel" | "lost") => (event: PointerEvent): void => {
    if (event.pointerId !== press?.id) return;
    const its = press;
    const isPress = how === "up" && (its.isSliding || Math.abs(spotOf(event).y - its.y) <= STILL.down); // a finger that went up was scrolling
    const left = Math.max(0, SEEN_MS - (event.timeStamp - its.since));
    press = undefined;
    clearTimeout(coming);
    root.removeAttribute("data-xpui-sliding");

    if (its.isThumb && its.on.on === "hour" && !its.isSliding) {
      if (isPress) {
        if (its.aim === undefined) aim(its, its.x); // quicker than it could be named: it is seen now
        if (its.aim !== undefined) drawing.with(landing, () => state.pickHour(its.aim!));
      }
    } else {
      if (how === "cancel") state.takeBack();
      state.settle();
      drawing.release();
    }
    if (its.isThumb) closing = setTimeout(close, how === "up" ? left : 0);
    if (its.isSudden && isPress) root.setAttribute("data-xpui-touched", "");
    const isTaken = its.on.on === "hour" || (its.on.on === "minute" && !its.isThumb);
    over = { on: its.on, isDone: its.isSliding || !isPress || isTaken || its.isFirst, at: event.timeStamp };
  };
  const lose = end("lost");
  row.addEventListener("pointerup", end("up"), { signal });
  row.addEventListener("pointercancel", end("cancel"), { signal });
  row.ownerDocument.addEventListener("lostpointercapture", lose, { signal, capture: true }); // once the row has gone from its place, only the document hears it

  /** A mouse that only looks. */
  function look(on: Under | undefined): void {
    const isOpen = on?.on === "hour" && !rules().isLocked && within(on.hour) === on.hour;
    if (isOpen) drawing.point(hourName(on.hour, rules().clock), on.hour);
    else drawing.point();
    drawing.pointMinute(on?.on === "minute" ? on.cell : undefined);
  }
  row.addEventListener("pointerleave", () => press || look(undefined), { signal });

  function wipe(): void {
    state.clear();
    slider.focus({ preventScroll: true });
  }

  // on the click and not before: a phone opens its keyboard only then, and a finger's own click would take the focus away again
  row.addEventListener("click", (event) => {
    const was = over && event.timeStamp - over.at < BESIDE_MS ? over : undefined;
    over = undefined;
    if (was?.isDone || rules().isLocked) return;
    const target = event.target as Node;
    if (event.detail === 0) {
      // from the keyboard or a screen reader, and so from nowhere
      if (clear.contains(target)) wipe();
      else if (halves.contains(target)) state.choose(am.contains(target) ? "am" : "pm");
      else if (open.contains(target) && !state.isTyping) type();
      return;
    }
    // WebKit leaves the press out after a link was dragged: then the click has to say where it was
    const on = was?.on ?? drawing.under(spotOf(event));
    if (on?.on === "hour") state.pickHour(on.hour);
    else if (on?.on === "minute") state.pickMinute(on.minute);
    else if (on?.on === "half") state.choose(on.half);
    else if (on?.on === "clear") wipe();
    else if (on && !state.isTyping) type();
  }, { signal });

  row.addEventListener("mousedown", (event) => {
    const on = press?.on ?? drawing.under(spotOf(event));
    if (on?.on === "hour" || on?.on === "minute") {
      event.preventDefault();
      slider.focus({ preventScroll: true });
    } else if (state.isTyping !== (event.target === figure)) event.preventDefault(); // the field waits for the click, and then nothing else takes its focus
  }, { signal });
  // the finger is somewhere else now, and what came for it goes
  row.ownerDocument.addEventListener("pointerdown", (event) => event.composedPath().includes(root) || root.removeAttribute("data-xpui-touched"), { signal, capture: true });
  // a thumb that rests on an hour is reading its name
  row.addEventListener("contextmenu", (event) => press?.isThumb && event.preventDefault(), { signal });

  signal.addEventListener("abort", () => {
    clearTimeout(coming);
    clearTimeout(closing);
  });
}
