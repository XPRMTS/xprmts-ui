import { createGlide } from "../../behaviours/glide.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createMount } from "../../core/runtime/index.ts";
import { mountButtons } from "../button/inside.ts";

export const defaults = {};

type Edges = Readonly<Record<"left" | "right" | "top" | "bottom", number>>;

/**
 * The choosing is the browser's own, and at rest the stylesheet alone draws it. On its way from one choice to another the mark
 * is a plate that glides, in two rows also from one to the other. It carries the words a second time in the colour they have on
 * it, so each letter changes exactly at its edge. Only the buttons inside need more, for their light and their press.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  mountButtons(root, signal);
  const inputs = [...root.querySelectorAll<HTMLInputElement>(".xpui-button-group__input")];
  if (inputs.length === 0) return {};
  const parts = inputs.map((input) => input.closest<HTMLElement>(".xpui-button-group__choice")!);

  /**
   * The edges of one on whole pixels of the screen, as the browser draws a ground at rest. They are counted from the plate, which
   * lies on whole pixels too: from a fraction one browser counts exactly and another from the next whole one.
   */
  function wholeEdges(element: HTMLElement): Edges {
    const box = element.getBoundingClientRect();
    const dense = root.ownerDocument.defaultView?.devicePixelRatio || 1;
    const whole = (edge: number): number => Math.round(edge * dense) / dense;
    const from = pointIn(root, { clientX: whole(box.left), clientY: whole(box.top) });
    const to = pointIn(root, { clientX: whole(box.right), clientY: whole(box.bottom) });
    return { left: from.x, right: to.x, top: from.y, bottom: to.y };
  }
  function placeOf(i: number): Edges {
    const { left, top } = wholeEdges(root);
    const part = wholeEdges(parts[i]!);
    return { left: part.left - left, right: part.right - left, top: part.top - top, bottom: part.bottom - top };
  }

  /** On whole pixels, less than one off the group. And the same row of words again, laid out by the same rules: they stand where the real ones stand, to the fraction. */
  function dress(plate: HTMLElement): void {
    const { width, height } = pointIn(root, { clientX: 0, clientY: 0 });
    const { left, right, top, bottom } = wholeEdges(root);
    for (const [side, off] of Object.entries({ left, right: width - right, top, bottom: height - bottom })) plate.style.setProperty(`--xpui-button-group-off-${side}`, `${off}px`);
    plate.replaceChildren(
      // a choice that the page has hidden or taken away since takes no room, so it has no copy either
      ...parts.filter(({ offsetWidth }) => offsetWidth > 0).map((part) => {
        const word = root.ownerDocument.createElement("span");
        word.className = "xpui-button-group__item xpui-button-group__word";
        word.textContent = part.textContent;
        return word;
      }),
    );
  }

  createGlide(
    { root, motion, signal },
    { plate: "xpui-button-group__plate", edge: (name) => `--xpui-button-group-${name}`, parts, chosen: () => inputs.findIndex((input) => input.checked), placeOf, dress },
    { left: 0, right: 0, top: 0, bottom: 0 },
  );
  return {};
});
