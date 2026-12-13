import { pointIn } from "../../behaviours/point.ts";
import { createSprings, type Springs } from "../../behaviours/springs.ts";
import { FINGER_MS } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

export const defaults = {};

/** A side of a place, as seen: the color comes in over one and goes out over one. */
export type Side = "left" | "right";

const PRINTING = "data-xpui-printing";
const DRAWN = "data-xpui-drawn";
const A = "--xpui-logo-row-a";
const B = "--xpui-logo-row-b";

interface Place {
  readonly li: HTMLElement;
  readonly edges: Springs<"a" | "b">;
}

/**
 * Where the color stands in a place: between two straight edges, `a` and `b`, shares of its width from the left. Clear is
 * `a = b`, whole is 0 and 1. Coming in it starts at the side it comes from; going out both edges run to the side it leaves by.
 */
export function edgesFor(now: { a: number; b: number }, coming: boolean, side: Side): { start?: { a: number; b: number }; to: { a: number; b: number } } {
  if (!coming) return { to: side === "right" ? { a: 1, b: 1 } : { a: 0, b: 0 } };
  const isClear = now.b - now.a <= 0;
  const at = side === "left" ? 0 : 1;
  return { ...(isClear && { start: { a: at, b: at } }), to: { a: 0, b: 1 } };
}

/**
 * One place at a time prints in its own color: the one under a mouse or pen, else the one a finger rests on, else the one the
 * keyboard is on. When it moves to another, the color of the old one goes out on the side of the new one, and the new one's
 * comes in from the side of the old one, so the color seems to pass through the cut between them.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const page = root.ownerDocument;
  const view = page.defaultView!;
  const places = new Map<HTMLElement, Place>();
  let hovered: HTMLElement | undefined;
  let touched: HTMLElement | undefined;
  let focused: HTMLElement | undefined;
  let pointed: HTMLElement | undefined; // by the page, through the handle
  let shown: HTMLElement | undefined;
  let finger: ReturnType<typeof setTimeout> | undefined;

  const isRtl = (): boolean => view.getComputedStyle(root).direction === "rtl";

  function placeOf(li: HTMLElement): Place {
    let place = places.get(li);
    if (place) return place;
    const edges = createSprings({ root, motion, signal }, { a: 0, b: 0 }, ({ a, b }) => {
      // less than half a pixel of color is none
      const width = li.offsetWidth || 1;
      const isClear = (b - a) * width < 0.5;
      const state = isClear ? undefined : a * width < 0.5 && (1 - b) * width < 0.5 ? "whole" : "cut";
      if (state === undefined) li.removeAttribute(PRINTING);
      else if (li.getAttribute(PRINTING) !== state) li.setAttribute(PRINTING, state);
      li.style.setProperty(A, String(isClear ? 0 : a));
      li.style.setProperty(B, String(isClear ? 0 : b));
    });
    place = { li, edges };
    places.set(li, place);
    return place;
  }

  /** The side of `li` nearest to a point, or to another place. */
  function sideAt(li: HTMLElement, at: { clientX: number; clientY: number } | HTMLElement): Side {
    if ("clientX" in at) {
      const { x, width } = pointIn(li, at);
      return x < width / 2 ? "left" : "right";
    }
    const [here, there] = [li.getBoundingClientRect(), at.getBoundingClientRect()];
    const [mid, other] = [here.left + here.width / 2, there.left + there.width / 2];
    if (Math.abs(mid - other) > 1) return other < mid ? "left" : "right";
    return there.top < here.top === !isRtl() ? "left" : "right"; // the one before it in the reading order
  }

  function move(li: HTMLElement, coming: boolean, side: Side): void {
    const { edges } = placeOf(li);
    const { start, to } = edgesFor(edges.now, coming, side);
    if (start) edges.set(start);
    edges.to(to, springs.turn, { a: li.offsetWidth, b: li.offsetWidth });
  }

  /** Which place should print now, and from where a pointer came in or went out. */
  function show(point?: { clientX: number; clientY: number }, from?: Side): void {
    const next = hovered ?? touched ?? focused ?? pointed;
    if (next === shown) return;
    const last = shown;
    shown = next;
    if (last) move(last, false, next ? sideAt(last, next) : point ? sideAt(last, point) : isRtl() ? "left" : "right");
    if (next) move(next, true, last ? sideAt(next, last) : point ? sideAt(next, point) : (from ?? (isRtl() ? "right" : "left")));
  }

  const placeIn = (target: EventTarget | null): HTMLElement | undefined => {
    const li = (target as Element | null)?.closest?.<HTMLElement>(".xpui-logo-row__place");
    return li && root.contains(li) ? li : undefined;
  };

  root.addEventListener(
    "pointerover",
    (event) => {
      if (event.pointerType === "touch") return;
      const li = placeIn(event.target);
      if (li === hovered) return;
      hovered = li;
      show(event);
    },
    { signal },
  );
  root.addEventListener(
    "pointerout",
    (event) => {
      if (event.pointerType === "touch" || !hovered) return;
      if (placeIn(event.relatedTarget) === hovered) return;
      if (placeIn(event.relatedTarget)) return; // the next place's pointerover says where it went
      hovered = undefined;
      show(event);
    },
    { signal },
  );

  // a finger prints only once it is plainly not scrolling, and a scroll takes it back
  root.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType !== "touch") return;
      clearTimeout(finger);
      const li = placeIn(event.target);
      const at = { clientX: event.clientX, clientY: event.clientY };
      finger = setTimeout(() => {
        touched = li;
        show(at);
      }, FINGER_MS);
    },
    { signal },
  );
  root.addEventListener(
    "pointercancel",
    (event) => {
      if (event.pointerType !== "touch") return;
      clearTimeout(finger);
      if (!touched) return;
      touched = undefined;
      show(event);
    },
    { signal },
  );
  // a finger anywhere else on the page lets go of it
  page.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType !== "touch" || !touched || placeIn(event.target)) return;
      touched = undefined;
      show();
    },
    { signal, capture: true },
  );

  root.addEventListener(
    "focusin",
    (event) => {
      const li = placeIn(event.target);
      focused = li && (event.target as Element).matches(":focus-visible") ? li : undefined;
      show();
    },
    { signal },
  );
  root.addEventListener(
    "focusout",
    (event) => {
      // moving to another place: the next focus is not there yet to be asked about, so its focusin says what shows and from where
      if (placeIn(event.relatedTarget)) return;
      focused = undefined;
      show();
    },
    { signal },
  );

  root.setAttribute(DRAWN, "");
  signal.addEventListener("abort", () => {
    clearTimeout(finger);
    root.removeAttribute(DRAWN);
    for (const li of places.keys()) {
      li.removeAttribute(PRINTING);
      li.style.removeProperty(A);
      li.style.removeProperty(B);
    }
  });

  return {
    /** Prints the mark at `index`, as if a hand came in from `side`, or none. For a page that points at one itself. */
    point(index: number | undefined, side?: Side): void {
      pointed = index === undefined ? undefined : root.querySelectorAll<HTMLElement>(".xpui-logo-row__place")[index];
      show(undefined, side);
    },
  };
});
