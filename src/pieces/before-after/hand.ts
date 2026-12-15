import { CATCH } from "./edge.ts";

/** What can be pressed or written in: a press there is its own, until the hand moves sideways. */
const CONTROLS = "button, input, label, a";
/** So far sideways a press goes before it carries the edge: a mouse, a finger. */
const SIDEWAYS = { mouse: 4, finger: 8 };

/** All places in px from the top left of the box. */
export interface Hand {
  /** Reads where the box is: when a pointer arrives and when it goes down, never at a move. */
  measure(): { readonly left: number; readonly top: number };
  /** Where the edge stands. */
  at(): number;
  /** It is over the box, and nothing is held. Never a finger. */
  near(x: number, y: number): void;
  /** It takes hold of the edge, or of the bare ground: the edge comes to it. */
  take(x: number, y: number): void;
  /** It carries the edge. */
  carry(x: number, y: number): void;
  /** It lets go. `stays`: it's a mouse, and still there. */
  drop(stays: boolean): void;
  /** A finger is on the edge and has not moved yet. */
  touch(x: number, y: number): void;
  away(): void;
}

/** Tells the edge what a mouse, a pen or a finger does with it. Presses on the parts of the card stay theirs, also right at the edge. */
export function watchHand(stage: HTMLElement, hand: Hand, isBare: (target: EventTarget | null) => boolean, signal: AbortSignal): void {
  let box = { left: 0, top: 0 };
  let press: { readonly pointer: number; readonly x: number; readonly y: number; readonly onEdge: boolean; readonly slack: number; holds: boolean } | undefined;
  const place = (event: PointerEvent): [number, number] => [event.clientX - box.left, event.clientY - box.top];
  const isOnEdge = (event: PointerEvent): boolean => Math.abs(place(event)[0] - hand.at()) <= CATCH;

  function hold(event: PointerEvent): void {
    press!.holds = true;
    stage.setPointerCapture(event.pointerId);
    stage.setAttribute("data-xpui-dragged", "");
    hand.take(...place(event));
  }

  stage.addEventListener("pointerenter", () => void (box = hand.measure()), { signal });
  stage.addEventListener("pointermove", (event) => {
    if (!press) {
      if (event.pointerType === "touch") return;
      stage.toggleAttribute("data-xpui-near", isOnEdge(event));
      return hand.near(...place(event));
    }
    if (event.pointerId !== press.pointer) return;
    if (press.holds) return hand.carry(...place(event));
    if (!(event.buttons & 1)) return void (press = undefined); // it came up where nobody heard it, outside the window
    const sideways = Math.abs(event.clientX - press.x);
    if (sideways >= press.slack && sideways >= Math.abs(event.clientY - press.y)) hold(event);
  }, { signal });
  stage.addEventListener("pointerleave", () => {
    if (press?.holds) return;
    stage.removeAttribute("data-xpui-near");
    hand.away();
  }, { signal });

  stage.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || press?.holds) return;
    box = hand.measure();
    const onEdge = isOnEdge(event);
    const bare = isBare(event.target);
    if (!onEdge && !bare) return;
    const finger = event.pointerType === "touch";
    const isControl = (event.target as HTMLElement).closest?.(CONTROLS) != null;
    press = { pointer: event.pointerId, x: event.clientX, y: event.clientY, onEdge, slack: finger ? SIDEWAYS.finger : SIDEWAYS.mouse, holds: false };
    if (finger && onEdge) hand.touch(...place(event));
    // a finger may be about to scroll the page, and a control may be about to be pressed: both wait for a move sideways
    if (finger || isControl) return;
    event.preventDefault(); // no words are marked while the hand carries the edge
    hold(event);
  }, { signal });

  function release(event: PointerEvent): void {
    if (!press || event.pointerId !== press.pointer) return;
    const { holds, onEdge } = press;
    const stays = event.pointerType === "mouse";
    press = undefined;
    stage.removeAttribute("data-xpui-dragged");
    if (!holds && !onEdge && event.type === "pointerup") {
      hand.take(...place(event)); // a finger that only tapped the bare ground
      hand.drop(stays);
    } else if (holds) hand.drop(stays);
    else if (!stays) hand.away();
  }
  // a press on a control may end outside, and is not captured: the page hears it
  for (const end of ["pointerup", "pointercancel"] as const) stage.ownerDocument.addEventListener(end, release, { signal });
  // a touch is captured to the child first pressed, and that child hears it end when the stage takes the capture: only the stage's own end is ours
  stage.addEventListener("lostpointercapture", (event) => void (event.target === stage && release(event)), { signal });
}
