import { createLight, type Light } from "../../behaviours/light.ts";
import { onTouch, type Point } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { layLines, linesOf, type Lines } from "./lines.ts";
import { createMovement, type Place } from "./movement.ts";

export const defaults = {};

const STATE = "data-xpui-state";

export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const words = root.querySelector<HTMLElement>(".xpui-text-link__words");
  // a link in a sentence may be mounted by the sentence around it
  const link = words?.parentElement ?? root;
  let lines: Lines | undefined;
  let lit: { readonly layer: HTMLElement; readonly light: Light } | undefined;

  /** The lines as they are broken now. They are laid at the first touch and go when the link is whole again. */
  function laid(): Lines {
    const widths = linesOf(words!.getClientRects()).map(({ left, right }) => right - left);
    if (!lines || widths.length !== lines.widths.length || widths.some((width, i) => Math.abs(width - lines!.widths[i]!) > 0.5)) {
      lines?.remove();
      lines = layLines(link, words!);
      lines.draw([]);
    }
    return lines;
  }
  function lift(): void {
    lines?.remove();
    lines = undefined;
  }

  const movement = createMovement(
    { root, motion, signal },
    () => lines ?? laid(),
    (cuts) => lines?.draw(cuts),
    () => {
      lift();
      link.setAttribute(STATE, "rest");
    },
  );

  /** Without a point it is the keyboard, and the link opens from where it begins. */
  function placeOf(point?: Point): Place {
    const { at, widths, toLeft } = laid();
    if (!point) return { line: 0, x: toLeft ? widths[0]! : 0 };
    const { line, left } = at(point.clientY);
    return { line, x: point.clientX - left };
  }
  const isShown = (): boolean => words !== null && linesOf(words.getClientRects()).length > 0;
  const inSentence = (): boolean => link.getAttribute("data-xpui-place") !== "alone";

  let held = false;
  onTouch(
    link,
    signal,
    {
      press(point) {
        if (!isShown()) return;
        held = true;
        const place = placeOf(point);
        link.setAttribute(STATE, "held");
        movement.press(place);
        if (!lit) {
          const layer = link.ownerDocument.createElement("span");
          layer.className = "xpui-text-link__light";
          lit = { layer, light: createLight([{ layer, on: "accent" }], signal) };
        }
        lines!.blocks[place.line]!.prepend(lit.layer);
        lit.light.hold(point);
      },
      drag: (point) => lit?.light.follow(point),
      release(done) {
        if (!held) return;
        held = false;
        link.setAttribute(STATE, "touched");
        lit?.light.leave(done ? "end" : undefined);
        movement.release(done);
      },
    },
    ["Enter"],
  );

  // in a sentence the line parts under a real pointer. Alone, the stylesheet runs it on into the arrow
  link.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || held || !inSentence() || !isShown()) return;
    const place = placeOf(event);
    link.setAttribute(STATE, "touched");
    movement.near(place);
  }, { signal });
  link.addEventListener("pointerleave", () => lines && movement.near(), { signal });

  link.setAttribute(STATE, "rest");
  signal.addEventListener("abort", () => {
    lift();
    link.removeAttribute(STATE);
  });
  return {};
});
