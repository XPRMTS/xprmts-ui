import { pointIn } from "../../behaviours/point.ts";
import { FINGER_MS, type Point } from "../../behaviours/touch.ts";

/** A press that moves further than this many px is a pull. */
const SLOP = 4;
/** A slice opens when it is let go past this part of the way, or sooner with a flick. */
export const FAR = 0.3;
const FLICK = { share: 0.06, ms: 260 } as const;

export interface PullAnswers {
  /** Which slice the event is on. */
  at(event: Event): number;
  /** Which one is open. */
  current(): number;
  /** A pointer is over a slice, or over none: -1. */
  near(at: number): void;
  /** Someone has taken hold. A finger that only scrolls by is never told. */
  hold(at: Point): void;
  follow(at: Point): void;
  /** `towards` would be open for that share of the way. */
  show(towards: number, share: number): void;
  /** It was let go. `towards` is the one that is to open. Without it everything goes back. A tap says nothing: its click does. */
  leave(end: { readonly towards?: number; readonly isTap: boolean }): void;
}

interface Pull {
  readonly pointer: number;
  readonly from: number;
  readonly hit: number;
  readonly since: number;
  moved: boolean;
  towards: number;
  share: number;
  /** The furthest it has been from where it began, as a share of the way. */
  reach: number;
}

/** A hand on the row: pulls the neighbour in, or the slice that was taken hold of. Half the width is all the way. */
export function onPull(choice: HTMLElement, count: number, signal: AbortSignal, answers: PullAnswers): { isOn(): boolean } {
  let pull: Pull | undefined;
  let coming: ReturnType<typeof setTimeout> | undefined;
  let held = false;
  let swallow = false;

  const isRtl = (): boolean => choice.ownerDocument.defaultView?.getComputedStyle(choice).direction === "rtl";

  function isOnRow(at: Point): boolean {
    const { y, height } = pointIn(choice, at);
    return y >= 0 && y <= height;
  }

  function land(at: Point, hit: number): void {
    clearTimeout(coming);
    if (held) return;
    held = true;
    answers.hold(at);
    answers.near(hit);
  }

  function drag(event: PointerEvent): void {
    if (!pull) return;
    const { x, width } = pointIn(choice, event);
    const moved = (x - pull.from) * (isRtl() ? -1 : 1);
    pull.reach = Math.max(pull.reach, Math.abs(moved) / (width / 2));
    if (!pull.moved) {
      if (Math.abs(moved) <= SLOP) return;
      pull.moved = true;
      choice.setPointerCapture(event.pointerId);
      land(event, pull.hit);
    }
    const current = answers.current();
    const step = moved < 0 ? 1 : -1;
    const towards = Math.sign(pull.hit - current) === step ? pull.hit : current + step;
    const share = towards >= 0 && towards < count ? Math.min(1, Math.abs(moved) / (width / 2)) : 0;
    Object.assign(pull, { towards: share > 0 ? towards : current, share });
    answers.show(towards, share);
  }

  function letGo(event: Point, done: boolean): void {
    if (!pull) return;
    const { moved, share, reach, since, hit } = pull;
    // a tap that slipped still means its slice. One that was pulled away and brought back does not
    const isSlip = reach <= FLICK.share && hit >= 0 && hit !== answers.current() && isOnRow(event);
    const towards = isSlip ? hit : pull.towards;
    pull = undefined;
    if (done) land(event, hit); // a tap that was quicker than the wait is still seen
    clearTimeout(coming);
    held = false;
    if (!moved) return answers.leave({ isTap: done });
    swallow = true;
    setTimeout(() => (swallow = false)); // the click of a pull comes at once, or not at all
    const isFlick = share > FLICK.share && performance.now() - since < FLICK.ms;
    answers.leave({ isTap: false, ...(done && (share > FAR || isFlick || isSlip) && { towards }) });
  }

  choice.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    const hit = answers.at(event);
    pull = { pointer: event.pointerId, from: pointIn(choice, event).x, hit, since: performance.now(), moved: false, towards: answers.current(), share: 0, reach: 0 };
    if (event.pointerType !== "touch") return land(event, hit);
    const { clientX, clientY } = event;
    clearTimeout(coming);
    coming = setTimeout(land, FINGER_MS, { clientX, clientY }, hit);
  }, { signal });
  choice.addEventListener("pointermove", (event) => {
    if (pull?.pointer === event.pointerId && event.buttons === 0) letGo(event, false); // it came up where nobody told us
    if (pull?.pointer === event.pointerId) {
      drag(event);
      if (held) answers.follow(event);
    } else if (event.pointerType !== "touch") answers.near(answers.at(event));
  }, { signal });
  choice.addEventListener("pointerleave", ({ pointerType }) => {
    if (pointerType !== "touch" && !pull?.moved) answers.near(-1);
  }, { signal });
  for (const end of ["pointerup", "pointercancel"] as const) {
    choice.ownerDocument.addEventListener(end, (event) => {
      if (event.pointerId === pull?.pointer) letGo(event, end === "pointerup");
    }, { signal, capture: true });
  }
  choice.addEventListener("click", (event) => {
    if (swallow && event.isTrusted) event.preventDefault();
  }, { signal, capture: true });
  choice.addEventListener("dragstart", (event) => event.preventDefault(), { signal });
  signal.addEventListener("abort", () => {
    clearTimeout(coming);
    pull = undefined;
  });

  return { isOn: () => pull !== undefined };
}
