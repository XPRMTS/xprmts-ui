import type { PieceContext } from "../core/runtime/index.ts";
import { springs } from "../tokens/motion.ts";
import { createSwelling, type SwellingPicture } from "./caret-picture.ts";
import { caretPlace, type Place } from "./caret-place.ts";
import { along, clamp, DEEP, lengthOf, pointAt, RING, WIDE, type Edge, type Rim } from "./caret-shape.ts";
import { pointIn } from "./point.ts";
import { createSprings } from "./springs.ts";

export interface Caret {
  /** The caret's place has changed: measure again. Works at once, and may be called in every frame. Without the focus it does nothing. */
  measure(): void;
  /** Takes it away, also before the signal does. */
  detach(): void;
}

/** How far the light in the ring reaches. */
const REACH = 56;
/** Further than any letter: a click, Home or End, another line. */
const FAR = 60;
/** A press and the focus that comes of it. */
const PRESSED_MS = 500;

export interface CaretOptions {
  /** What has the edge, where that is not the field itself but something around it. It needs a position, as the field's parent does otherwise. */
  readonly box?: HTMLElement;
  /** What the edge of the field in use is drawn with: its border, with a soft ring around it, or a solid outline. */
  readonly line?: "border" | "outline";
}

interface Drawing {
  readonly view: Window & typeof globalThis;
  readonly host: HTMLElement;
  readonly inside: ShadowRoot;
  readonly light: HTMLElement;
  readonly swelling: SwellingPicture;
  readonly size: ResizeObserver;
  /** Show and Hide change the field's type, and no event tells. */
  readonly kind: MutationObserver;
}

/** Puts the two layers on the box: the light in the ring around it, and what makes its edge thicker. */
function draw(field: HTMLElement, box: HTMLElement, line: "border" | "outline", measure: () => void, signal: AbortSignal): Drawing {
  const page = field.ownerDocument;
  const view = page.defaultView!;
  const host = page.createElement("span");
  host.className = "xpui-caret";
  host.ariaHidden = "true";
  // closed: no style of the page reaches it, and nothing that reads the page finds what is measured in it
  const inside = host.attachShadow({ mode: "closed" });
  const light = page.createElement("span");
  const styles = { position: "absolute", inset: `-${RING}px`, "box-sizing": "border-box", border: `${RING}px solid currentColor`, opacity: "0", ...(line === "outline" && { display: "none" }) }; // without a soft ring there is nothing for it to be in
  for (const [name, value] of Object.entries(styles)) light.style.setProperty(name, value);
  inside.append(light);
  const swelling = createSwelling(host, inside, signal);
  // it begins in the colour that the edge has at this moment, and goes on from there with it
  const style = view.getComputedStyle(box);
  host.style.setProperty("color", line === "border" ? style.borderTopColor : style.outlineColor);
  if (box === field) field.after(host);
  else box.append(host);
  void view.getComputedStyle(host).color;
  host.style.removeProperty("color");
  return { view, host, inside, light, swelling, size: new view.ResizeObserver(measure), kind: new view.MutationObserver(measure) };
}

/** The kinds in which a browser says where the caret is. For `email` and `number` it doesn't, and then the ring is all there is. */
const TOLD = /^(text|search|tel|url|password|textarea)$/;

/**
 * The edge of a text field is a little thicker above and below the caret, and goes with it. It grows out of the edge where
 * someone clicks and runs to the caret from there, spreads over what is marked, and flows back into the edge when the field is
 * left. It is drawn over the edge in the edge's own colour, so there is no seam, and never where letters are.
 *
 * Nothing of it is in the page before the field is used for the first time.
 */
export function attachCaret({ root, motion, signal }: Pick<PieceContext<object>, "root" | "motion" | "signal">, field: HTMLInputElement | HTMLTextAreaElement, { box = field, line = "border" }: CaretOptions = {}): Caret {
  const page = field.ownerDocument;
  const life = new AbortController();
  const own = AbortSignal.any([signal, life.signal]);
  const password = field.type === "password" || /password/.test(field.autocomplete);
  const place = caretPlace(field);
  let drawing: Drawing | undefined;

  let edge: Edge = { width: 0, height: 0, radius: 0 };
  let state: "away" | "coming" | "here" = "away";
  let pressed: { readonly x: number; readonly at: number } | undefined;

  const moves = createSprings({ root, motion, signal: own }, { from: 0, to: 0, up: 0, above: 1, below: 1 }, ({ from, to, up, above, below }) => {
    if (!drawing) return;
    const { light, swelling } = drawing;
    swelling.draw({ from: Math.min(from, to), to: Math.max(from, to), up }, [above, below]);
    const [left] = pointAt(edge, clamp(Math.min(from, to), 0, lengthOf(edge)), 0);
    const [right] = pointAt(edge, clamp(Math.max(from, to), 0, lengthOf(edge)), 0);
    // full strength over the swelling, then softly down on both sides: the length between two colours is where they are half and half
    const at = (x: number): string => `${(x + RING).toFixed(1)}px`;
    const mask = `linear-gradient(to right, transparent ${at(left - REACH)}, ${at(left - REACH * 0.3)}, currentColor ${at(left)}, currentColor ${at(right)}, ${at(right + REACH * 0.3)}, transparent ${at(right + REACH)})`;
    light.style.setProperty("mask-image", mask);
    light.style.setProperty("-webkit-mask-image", mask);
    light.style.setProperty("opacity", String(0.5 * clamp(up, 0, 1)));
  });

  /** Lays the drawing over the field, to the fraction of a pixel. True if what was in it is gone. */
  function lay({ view, host, light, swelling }: Drawing): boolean {
    const style = view.getComputedStyle(box);
    const { left, top } = host.getBoundingClientRect();
    const { x, y, width, height } = pointIn(box, { clientX: left, clientY: top });
    host.style.setProperty("left", `${(parseFloat(host.style.left) || 0) - x}px`);
    host.style.setProperty("top", `${(parseFloat(host.style.top) || 0) - y}px`);
    host.style.setProperty("width", `${width}px`);
    host.style.setProperty("height", `${height}px`);
    const corner = style.borderTopLeftRadius;
    const radius = corner.endsWith("%") ? (parseFloat(corner) / 100) * height : parseFloat(corner) || 0;
    edge = { width, height, radius: Math.min(radius, width / 2, height / 2) };
    light.style.setProperty("border-radius", radius > 0 ? `${edge.radius + RING}px` : "0");
    const [thick, off] = [parseFloat(style.outlineWidth) || 0, parseFloat(style.outlineOffset) || 0];
    const rim: Rim = line === "border" ? { inside: parseFloat(style.borderTopWidth) || 1, outside: 0 } : { inside: Math.max(0, -off), outside: Math.max(0, off + thick) };
    return swelling.lay(edge, rim, box.getBoundingClientRect());
  }

  /** Where it is on the edge: on the box's own, which may be larger than the field in it. */
  function find({ inside }: Drawing): (Place & { readonly ends: readonly [from: number, to: number] }) | undefined {
    const at = place(inside);
    if (!at) return undefined;
    const { left, top } = field.getBoundingClientRect();
    const start = box === field ? 0 : pointIn(box, { clientX: left, clientY: top }).x;
    return { ...at, ends: [along(edge, at.from + start), along(edge, at.to + start)] };
  }

  function measure(): void {
    if (state !== "here" || !drawing) return;
    if (!field.isConnected) return leave(); // taken away while it had the focus: not every browser tells
    const isGone = lay(drawing);
    const at = find(drawing);
    if (!at) return leave();
    if (isGone) moves.set({}); // the caret may be where it was, and then nothing below draws
    const [from, to] = [at.ends[0] - WIDE / 2, at.ends[1] + WIDE / 2];
    // A reveal can change the glyph widths and scroll offset in the same frame.
    // Keep the position at the insertion point. Only the focus depth animates.
    if (password || field.inputMode === "numeric") moves.set({ from, to });
    else {
      const { now } = moves;
      // the end that goes first is quick, the other one comes after it: that is its weight. A long way it runs slower, to be seen
      const [first, second] = Math.max(Math.abs(from - now.from), Math.abs(to - now.to)) > FAR ? [springs.turn, springs.sheet] : [springs.track, springs.settle];
      moves.to({ from }, from < now.from ? first : second, { from: 1 }); // in pixels, so that it lands without a jump on a wide field too
      moves.to({ to }, to > now.to ? first : second, { to: 1 });
    }
    moves.to({ up: 1 }, springs.settle);
    moves.to({ above: clamp(at.above / (DEEP + 1), 0, 1), below: clamp(at.below / (DEEP + 1), 0, 1) }, springs.touch);
  }

  /** What was measured last, until the next frame. */
  let seen: readonly unknown[] | undefined;
  /**
   * One letter sets off up to four events, all with the same caret. In a long paragraph each measuring takes milliseconds, so
   * within a frame only the first one counts, unless the text, the caret or the scrolling is another one by then.
   */
  function hear(): void {
    if (state !== "here" || !drawing) return;
    const now = [field.value, field.selectionStart, field.selectionEnd, field.scrollLeft, field.scrollTop, field.type];
    if (seen?.every((its, i) => its === now[i])) return;
    if (!seen) drawing.view.requestAnimationFrame(() => void (seen = undefined));
    seen = now;
    measure();
  }

  function come(): void {
    if (state !== "away" || !TOLD.test(field.type) || field.readOnly) return;
    state = "coming";
    drawing ??= draw(field, box, line, measure, own);
    const { view } = drawing;
    // the browser puts the caret where it belongs only after it has given the focus
    view.requestAnimationFrame(() => {
      if (state !== "coming" || own.aborted || !drawing) return;
      state = "here";
      lay(drawing);
      // almost flat, at most a fifth of a pixel: it comes out at the new place, and what is left of it goes on from there
      if (moves.now.up < 0.05) {
        const born = pressed && performance.now() - pressed.at < PRESSED_MS ? along(edge, clamp(pressed.x, 0, edge.width)) : undefined;
        const [from, to] = born === undefined ? (find(drawing)?.ends ?? [0, 0]) : [born, born];
        moves.set({ from, to });
      }
      watch(drawing, true);
      measure();
    });
  }

  function leave(): void {
    if (state === "away") return;
    state = "away";
    if (drawing) watch(drawing, false);
    moves.to({ up: 0 }, springs.glide); // slower than it came, and as slowly as the ring and the colour go: the stylesheet has the same spring
  }

  /** A button that empties the field, or a form that takes everything back: no event says that the caret has moved. */
  function after(): void {
    drawing?.view.requestAnimationFrame(measure);
  }

  function watch({ size, kind }: Drawing, on: boolean): void {
    const change = on ? "addEventListener" : "removeEventListener";
    page[change]("selectionchange", hear);
    for (const type of ["click", "reset"]) page[change](type, after);
    for (const type of ["input", "scroll", "selectionchange"]) field[change](type, hear);
    page.fonts?.[change]("loadingdone", measure);
    page.defaultView?.[change]("resize", measure); // also when someone zooms: then the pixels are others
    if (on) {
      size.observe(box);
      kind.observe(field, { attributeFilter: ["type"] });
    } else {
      size.disconnect();
      kind.disconnect();
    }
  }

  const press = (event: Event): void => void (pressed = { x: pointIn(box, event as PointerEvent).x, at: performance.now() });
  field.addEventListener("pointerdown", press, { signal: own });
  field.addEventListener("pointerup", press, { signal: own }); // a finger gives the focus only as it lifts
  field.addEventListener("focus", come, { signal: own });
  field.addEventListener("blur", leave, { signal: own });
  own.addEventListener("abort", () => {
    state = "away";
    if (drawing) watch(drawing, false);
    drawing?.host.remove();
  });
  if (field.matches(":focus")) come();

  return { measure, detach: () => life.abort() };
}
