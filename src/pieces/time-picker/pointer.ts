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
  readonly parts: Pick<Parts, "row" | "open" | "halves" | "am" | "figure" | "slider">;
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
  /** Where it went down, in the row's own pixels. */
  readonly x: number;
  readonly y: number;
  readonly since: number;
  /** What a slide counts from. */
  time: number | undefined;
  place: number;
  isSliding: boolean;
  /** The hour a thumb would take if it let go now. */
  aim?: number | undefined;
}

/** This far it is still a press: across, and up or down. */
const STILL = { across: 4, down: 10 };
/** Out of nothing it takes more, so that a press that slips is no time. */
const PULL = 8;
/** A click this long after a press is one that came without. */
const BESIDE_MS = 700;

/**
 * Mouse, pen and finger on the row. A mouse takes an hour when it goes down and can slide on. A finger sees it named first,
 * can still slide to another, and takes it when it lets go. am, pm and typing wait for the click.
 */
export function onHands({ root, signal, parts: { row, open, halves, am, figure, slider }, state, drawing, rules, hint, type }: Hands): void {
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
      drawing.light(Math.max(0, drawing.place));
      return drawing.above(wordsNow(), x);
    }
    const hour = within(its.aim); // outside the limits it sees what it will get, and is told why when it has it
    drawing.part(hour);
    drawing.light(hour);
    drawing.above(hourName(hour, rules().clock), x);
  }

  function close(): void {
    clearTimeout(closing);
    closing = undefined;
    drawing.above();
    drawing.part();
  }

  row.addEventListener("pointerdown", (event) => {
    if (press?.id === event.pointerId) lose(event);
    if (!event.isPrimary || event.button !== 0 || press || rules().isLocked) return;
    const spot = spotOf(event);
    const on = drawing.under(spot);
    over = undefined;
    if (!on || (state.isTyping && on.on === "figure")) return; // the caret is the browser's
    root.setAttribute("data-xpui-by", "pointer");
    drawing.point();
    drawing.pointMinute();
    const its: Press = { id: event.pointerId, on, isThumb: event.pointerType === "touch", ...spot, since: event.timeStamp, time: state.time, place: drawing.place, isSliding: false };
    press = its;
    row.setPointerCapture(event.pointerId);
    if (its.isThumb) {
      if (closing !== undefined) close();
      if (on.on === "hour") coming = setTimeout(aim, FINGER_MS, its, spot.x);
      return;
    }
    if (on.on !== "hour" && on.on !== "minute") return;
    state.begin();
    if (on.on === "hour") state.pickHour(on.hour);
    else state.pickMinute(on.minute);
    Object.assign(its, { time: state.time, place: drawing.place });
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
    const isAiming = its.isThumb && its.on.on === "hour";
    if (!its.isSliding) {
      if (Math.abs(dx) < (its.time === undefined && !isAiming ? PULL : STILL.across)) return;
      if (its.isThumb && Math.abs(spot.y - its.y) > Math.abs(dx)) return; // more up or down than across: the page scrolls
      its.isSliding = true;
      clearTimeout(coming);
      if (!isAiming) {
        state.begin();
        root.setAttribute("data-xpui-sliding", "");
      }
    }
    if (isAiming) return aim(its, spot.x);
    if (!state.isSliding) return; // the page has set a time under the hand
    if (its.on.on === "minute") state.slideTo((its.time ?? 0) + (dx / drawing.hour) * 60);
    else {
      // out of nothing the first hour is one blade away
      drawing.hold(within(its.place + dx / drawing.pitch));
      state.slideTo((its.time ?? -60) + (dx / drawing.pitch) * 60);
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

    if (its.isThumb && its.on.on === "hour") {
      if (isPress) {
        if (its.aim === undefined && !its.isSliding) aim(its, its.x); // quicker than it could be named: it is seen now
        if (its.aim !== undefined) drawing.with(landing, () => state.pickHour(its.aim!));
      }
    } else {
      if (how === "cancel") state.takeBack();
      state.settle();
      drawing.release();
    }
    if (its.isThumb) {
      closing = setTimeout(close, how === "up" ? left : 0);
      drawing.dim(Math.max(60, left));
    }
    const isTaken = its.on.on === "hour" || (its.on.on === "minute" && !its.isThumb);
    over = { on: its.on, isDone: its.isSliding || !isPress || isTaken, at: event.timeStamp };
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

  // on the click and not before: a phone opens its keyboard only then, and a finger's own click would take the focus away again
  row.addEventListener("click", (event) => {
    const was = over && event.timeStamp - over.at < BESIDE_MS ? over : undefined;
    over = undefined;
    if (was?.isDone || rules().isLocked) return;
    const target = event.target as Node;
    if (event.detail === 0) {
      // from the keyboard or a screen reader, and so from nowhere
      if (halves.contains(target)) state.choose(am.contains(target) ? "am" : "pm");
      else if (open.contains(target) && !state.isTyping) type();
      return;
    }
    // WebKit leaves the press out after a link was dragged: then the click has to say where it was
    const on = was?.on ?? drawing.under(spotOf(event));
    if (on?.on === "hour") state.pickHour(on.hour);
    else if (on?.on === "minute") state.pickMinute(on.minute);
    else if (on?.on === "half") state.choose(on.half);
    else if (on && !state.isTyping) type();
  }, { signal });

  row.addEventListener("mousedown", (event) => {
    const on = press?.on ?? drawing.under(spotOf(event));
    if (on?.on === "hour" || on?.on === "minute") {
      event.preventDefault();
      slider.focus({ preventScroll: true });
    } else if (state.isTyping !== (event.target === figure)) event.preventDefault(); // the field waits for the click, and then nothing else takes its focus
  }, { signal });
  // a thumb that rests on an hour is reading its name
  row.addEventListener("contextmenu", (event) => press?.isThumb && event.preventDefault(), { signal });

  signal.addEventListener("abort", () => {
    clearTimeout(coming);
    clearTimeout(closing);
  });
}
