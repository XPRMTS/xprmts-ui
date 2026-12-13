import { createLight } from "../../behaviours/light.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings } from "../../behaviours/springs.ts";
import type { PieceContext } from "../../core/runtime/index.ts";
import { defineSpring } from "../../core/spring.ts";
import { springs } from "../../tokens/motion.ts";

export type Part = "from" | "to" | "both";
export const clamp = (n: number, low: number, high: number): number => Math.max(low, Math.min(high, n));
const widening = defineSpring(1156, 1);
const REST = 7;
const ROOM = REST * 2 + 3; // even at equality there are two handles and a piece to take between them
/** The block ends this far under each handle, which is never narrower than REST. Its own edge is never on show: however a browser
 * rounds the two to whole pixels, or the width of the bar, nothing of the block can stand beyond a handle. */
const UNDER = 3;
/** A handle is drawn this wide, as in the stylesheet, and scaled down. Drawn 1px wide and scaled up it would be a fifth too narrow on a
 * screen at 125 %: a browser rounds the box to whole pixels first, and scales what that has left out as well. */
const DRAWN = 100;
const shift = (x: number): string => `translateX(${x}px)`;

/** Bind the drawing over the native fields. One spring carries the start, another the length.
 * Taking hold of the middle never retargets the length. */
export function drawing(context: PieceContext<object>) {
  const { root, signal } = context;
  const view = root.ownerDocument.defaultView!;
  const parts = (name: string) => root.querySelectorAll<HTMLElement>(`.xpui-range-slider__${name}`);
  const face = parts("face")[0]!;
  const bar = parts("bar")[0]!;
  const numbers = parts("number");
  const digits = parts("digits");
  const hands = parts("handle");
  const frame = parts("window")[0]!;
  const band = parts("band")[0]!;
  const lamp = parts("light")[0]!;
  const light = createLight([{ layer: lamp, on: "block" }], signal);
  let width = root.offsetWidth;
  const way = () => Math.max(1, width - ROOM);
  const pixel = (n: number) => Math.round(n * way() / 100);
  let from = 0, to = 0, grip = 0.5;
  let target = { start: 0, length: 0 };
  const said = [-1, -1]; // what the two numbers say
  let near = false;
  let held: Part | undefined;

  // The last few pixels before contact flatten out into two separate 44px targets.
  function place(a: number, b: number): void {
    const low = clamp(a, 22, width - 22), high = clamp(b, 22, width - 22);
    const space = high - low;
    const apart = space >= 52 ? space : 44 + Math.max(0, space - 36) ** 2 / 32;
    const start = clamp((low + high - apart) / 2, 22, width - 22 - apart);
    for (const i of [0, 1]) {
      const x = Math.round(start + i * apart) - 22;
      numbers[i]!.style.transform = `translateX(calc(var(--xpui-range-slider-dir) * ${x}px))`;
    }
  }

  /** The number is the value under its handle as that is drawn, so neither runs ahead. A strip of fixed lines lets it change without reflow. */
  function say(i: 0 | 1, value: number, pixelsLeft: number): void {
    const its = clamp(value + Math.round(pixelsLeft * 100 / way()), 0, 100);
    if (its !== said[i]) digits[i]!.style.transform = `translateY(${-(said[i] = its) * 20}px)`;
  }

  const shape = createSprings(context, { start: 0, length: 0, first: REST, last: REST }, ({ start, length, first, last }) => {
    const span = ROOM + clamp(length, 0, way());
    const left = clamp(start, 0, width - span), right = left + span;
    // Two straight edges reveal the block. The light inside it never stretches.
    const shown = span - 2 * UNDER;
    frame.style.transform = shift(left + UNDER);
    band.style.transform = shift(shown - width);
    lamp.style.transform = shift(width - shown + grip * span - UNDER);
    const room = (span - 3) / 2;
    const a = Math.min(room, first), b = Math.min(room, last);
    hands[0]!.style.transform = `${shift(left)} scaleX(${a / DRAWN})`;
    // the bar may be part of a pixel wider than `width`: at its very end the handle goes one further, and the bar cuts it
    hands[1]!.style.transform = `${shift(right - b)} scaleX(${(b + Math.max(0, right - width + 1)) / DRAWN})`;
    place(left + REST / 2, right - REST / 2);
    say(0, from, left - target.start);
    say(1, to, right - ROOM - target.start - target.length);
  });

  function paint(low: number, high: number, instant = false): void {
    // Round once. When a handle stays put, keep its exact pixel, even after moving both.
    if (!instant && high - low === to - from) {
      target.start = high === 100 ? way() - target.length : Math.min(pixel(low), way() - target.length);
    } else {
      const start = !instant && low === from ? target.start : pixel(low);
      const end = !instant && high === to ? target.start + target.length : pixel(high);
      target = { start, length: end - start };
    }
    from = low;
    to = high;
    if (instant) shape.set(target);
    else shape.to(target, springs.track, { start: 2, length: 2 });
  }

  function widen(): void {
    const size = (end: Part) => held === "both" || held === end ? 13 : near ? 9 : REST;
    shape.to({ first: size("from"), last: size("to") }, widening, { first: 1, last: 1 });
  }
  for (const type of ["pointerenter", "pointerleave"] as const) {
    face.addEventListener(type, (e) => {
      if (e.pointerType === "touch") return;
      near = type === "pointerenter";
      widen();
    }, { signal });
  }
  const lines = Array.from({ length: 101 }, (_, n) => n).join("\n");
  for (const reel of digits) reel.textContent = lines;
  const observer = new view.ResizeObserver(() => {
    const next = bar.offsetWidth;
    if (width === next) return;
    width = next;
    paint(from, to, true);
  });
  observer.observe(bar);
  signal.addEventListener("abort", () => {
    observer.disconnect();
    shape.set(target); // taken away on its way, nothing runs on
    for (const item of [...numbers, ...digits, ...hands, frame, band, lamp]) item.style.removeProperty("transform");
    for (const reel of digits) reel.textContent = ""; // the markup as it came
  });

  return {
    face, paint,
    take(event: PointerEvent) {
      const spot = pointIn(bar, event);
      const sign = view.getComputedStyle(bar).direction === "rtl" ? -1 : 1;
      const scale = sign * spot.width / (bar.getBoundingClientRect().width || 1);
      const x = sign > 0 ? spot.x : spot.width - spot.x;
      const a = shape.now.start + REST / 2, b = a + shape.now.length + ROOM - REST;
      const touch = event.pointerType === "touch";
      const reach = touch ? 22 : 11;
      const hit = (i: number) => event.target === hands[i] || numbers[i]!.contains(event.target as Node);
      const end = hit(0) ? "from" : hit(1) ? "to" : undefined;
      const middle = (a + b) / 2;
      const half = Math.max(touch ? 22 : 1.5, (b - a) / 2 - reach);
      const between = event.target === band || Math.abs(x - middle) <= half;
      const part: Part = end ?? (between ? "both" : x < middle ? "from" : "to");
      const outside = !end && (x < a - reach || x > b + reach);
      const base = part === "to" ? to : from;
      const initial = outside ? (x - (part === "to" ? ROOM - REST / 2 : REST / 2)) * 100 / way() : base;
      return {
        part,
        value(clientX: number) {
          const dx = (clientX - event.clientX) * scale;
          return !outside && Math.abs(dx) < 3 ? base : Math.round(initial + dx * 100 / way());
        },
        hold() {
          held = part;
          grip = part === "both" ? clamp((x - shape.now.start) / (shape.now.length + ROOM), 0, 1) : part === "from" ? 0 : 1;
          widen();
          light.hold();
        },
      };
    },
    release() {
      held = undefined;
      widen();
      light.leave();
    },
  };
}
