import { createLight, type Light } from "../../behaviours/light.ts";
import { onTouch, type Point } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { besideOf, layLines, linesOf, type Lines } from "./lines.ts";
import { createMovement } from "./movement.ts";

export const defaults = {};

const STATE = "data-xpui-state";

export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const words = root.querySelector<HTMLElement>(".xpui-text-link__words");
  // a link in a sentence may be mounted by the sentence around it
  const link = words?.parentElement ?? root;
  let lines: Lines | undefined;
  let lit: { readonly layer: HTMLElement; readonly light: Light } | undefined;
  let held = false;

  const movement = createMovement(
    { root, motion, signal },
    () => lines!, // it only moves while they are laid
    (cuts) => lines?.draw(cuts),
    () => {
      lines?.remove();
      lines = undefined;
      link.setAttribute(STATE, "rest");
    },
  );

  const isAlone = (): boolean => link.getAttribute("data-xpui-place") === "alone";

  /** The words may have been broken anew. */
  function check(): void {
    if (lines && !lines.fits()) movement.reset();
  }

  /** The lines as they are broken now. They are laid at the first touch and go when the link is whole again. */
  function laid(): Lines | undefined {
    check();
    if (lines || !words || signal.aborted || linesOf(words.getClientRects()).length === 0) return lines;
    const hasArrow = isAlone() || link.getAttribute("data-xpui-leads") === "away";
    const ends = [besideOf(link, "previousSibling"), hasArrow ? "" : besideOf(link, "nextSibling")] as const;
    const toLeft = link.ownerDocument.defaultView!.getComputedStyle(words).direction === "rtl";
    const made = layLines(link, words, toLeft ? [ends[1], ends[0]] : ends);
    made.draw([]);
    // a link that stands at an angle: the stylesheet shows the press on its own
    if (!made.fits()) {
      made.remove();
      link.setAttribute(STATE, "still");
      return undefined;
    }
    return (lines = made);
  }

  /** In a sentence the line parts. Alone, the stylesheet runs it on into the arrow. */
  function point(at?: Point | number): void {
    if (isAlone() || (held && at !== undefined)) return;
    const now = at === undefined ? lines : laid();
    if (!now) return;
    if (at !== undefined) link.setAttribute(STATE, "touched");
    movement.near(typeof at === "number" ? { line: 0, x: at * now.lines[0]!.width } : at && now.placeOf(at));
  }

  function press(at?: Point): void {
    const now = laid();
    if (!now) return;
    held = true;
    // without a point it is the keyboard, and the link opens from where it begins
    const place = at ? now.placeOf(at) : { line: 0, x: now.toLeft ? now.lines[0]!.width : 0 };
    link.setAttribute(STATE, "held");
    movement.press(place);
    if (!lit) {
      const layer = link.ownerDocument.createElement("span");
      layer.className = "xpui-text-link__light";
      lit = { layer, light: createLight([{ layer, on: "accent" }], signal) };
    }
    now.blocks[place.line]!.prepend(lit.layer);
    lit.light.hold(at);
  }

  function release(done = true): void {
    if (!held) return;
    held = false;
    lit?.light.leave(done ? "end" : undefined);
    if (lines) link.setAttribute(STATE, "touched");
    movement.release(done);
  }

  onTouch(link, signal, { press, drag: (at) => lit?.light.follow(at), release }, ["Enter"]);
  link.addEventListener("pointermove", (event) => event.pointerType !== "touch" && point(event), { signal });
  link.addEventListener("pointerleave", () => point(), { signal });
  link.ownerDocument.defaultView?.addEventListener("resize", check, { signal });

  function reset(): void {
    release(false);
    movement.reset();
  }
  link.setAttribute(STATE, "rest");
  signal.addEventListener("abort", () => {
    reset();
    link.removeAttribute(STATE);
  });

  return {
    /** Shows it as a pointer would, this far along the first line, from 0 to 1. Nothing: the pointer is gone. */
    point: (along?: number): void => point(along),
    /** The block stands up, as under Enter. Nothing is followed. */
    press: (): void => press(),
    /** And runs off the way the link goes. */
    release: (): void => release(),
    /** Whole, at once. */
    reset,
  };
});
