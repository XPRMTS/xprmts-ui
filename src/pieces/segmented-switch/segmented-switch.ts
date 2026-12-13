import { createGlide } from "../../behaviours/glide.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

/** From here on a press is a drag, and no tap any more. */
const DRAGS = 4;

/**
 * Radio buttons on one quiet surface. At rest the stylesheet alone draws it, from what the browser says is checked: so a form that
 * is put back, or a page that checks another one, needs nothing from here. While the choice is dragged or on its way, a plate
 * glides under the words as one whole area, and each word changes its colour as a whole.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const inputs = [...root.querySelectorAll<HTMLInputElement>(".xpui-segmented-switch__input")];
  const parts = inputs.map((input) => input.closest<HTMLElement>(".xpui-segmented-switch__part")!);
  const view = root.ownerDocument.defaultView!;
  const checked = (): number => inputs.findIndex((input) => input.checked);
  let drag: { readonly pointer: number; readonly from: number; readonly grip: number; moved: boolean } | undefined;

  const placeOf = (i: number): { left: number; right: number } => {
    const { offsetLeft, offsetWidth } = parts[i]!;
    return { left: offsetLeft, right: offsetLeft + offsetWidth };
  };

  /** Two copies of one markup would be one group, and only one of them could have a choice. The one mounted first gets a name of its own. */
  const given = inputs[0]?.name ?? "";
  const others = (): HTMLInputElement[] =>
    [...(root.getRootNode() as ParentNode).querySelectorAll<HTMLInputElement>(".xpui-segmented-switch__input")].filter((other) => !inputs.includes(other) && other.form === inputs[0]?.form);
  const isTaken = (name: string): boolean => others().some((other) => other.name === name);
  if (isTaken(given)) {
    let name = given;
    for (let i = 2; isTaken(name); i++) name = `${given}-${i}`;
    for (const input of inputs) input.name = name;
    // of one group the browser had let only the last keep its choice
    for (const group of [inputs, others().filter((other) => other.name === given)]) {
      if (!group.some((input) => input.checked)) for (const input of group) if (input.defaultChecked) input.checked = true;
    }
  }

  const glide = createGlide(
    { root, motion, signal },
    { plate: "xpui-segmented-switch__plate", edge: (name) => `--xpui-segmented-switch-${name}`, parts, chosen: checked, placeOf, isHeld: () => !!drag?.moved },
    { left: 0, right: 0 },
  );

  /** Where a drag would land: the nearest one that can be chosen. */
  function nearest(): number {
    const middle = (glide.goal.left + glide.goal.right) / 2;
    const off = (i: number): number => {
      const { left, right } = placeOf(i);
      return inputs[i]!.disabled ? Infinity : Math.abs((left + right) / 2 - middle);
    };
    return inputs.reduce((best, _, i) => (off(i) < off(best) ? i : best), glide.at);
  }
  /** While it is dragged, the word over the plate has the colour of a choice, and nothing is chosen yet. */
  function under(to?: number): void {
    root.toggleAttribute("data-xpui-dragged", to !== undefined);
    for (const [i, part] of parts.entries()) part.toggleAttribute("data-xpui-under", i === to);
  }

  root.addEventListener("pointerdown", (event) => {
    const { at } = glide;
    if (!event.isPrimary || event.button !== 0 || at < 0 || inputs[at]!.disabled) return;
    const { x } = pointIn(root, event);
    const { left, right } = placeOf(at);
    drag = x >= left && x <= right ? { pointer: event.pointerId, from: x, grip: x - left, moved: false } : undefined;
  }, { signal });

  root.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    const { x } = pointIn(root, event);
    if (!drag.moved) {
      if (Math.abs(x - drag.from) <= DRAGS) return;
      drag.moved = true;
      root.setPointerCapture(event.pointerId); // on past the edge, and over whatever is there
      glide.lift();
    }
    const wide = parts[glide.at]!.offsetWidth;
    const ends = [placeOf(0), placeOf(parts.length - 1)]; // written from the right, the first one is the last
    const left = Math.max(Math.min(...ends.map((end) => end.left)), Math.min(Math.max(...ends.map((end) => end.right)) - wide, x - drag.grip));
    glide.follow({ left, right: left + wide });
    under(nearest());
  }, { signal });

  for (const end of ["pointerup", "pointercancel"] as const) {
    view.addEventListener(end, (event) => {
      if (!drag || event.pointerId !== drag.pointer) return;
      const { moved } = drag;
      drag = undefined;
      if (!moved) return;
      under();
      if (end === "pointerup") {
        const to = nearest(); // and says so as a tap does
        if (to !== glide.at) inputs[to]!.click();
        inputs[to]!.focus({ preventScroll: true });
        skips = true;
        setTimeout(() => (skips = false), 0);
      }
      glide.go(glide.at);
    }, { signal });
  }
  // the browser ends a drag with a click on what is under the pointer, and that would choose again
  let skips = false;
  root.addEventListener("click", (event) => {
    if (!skips) return;
    event.preventDefault();
    event.stopPropagation();
  }, { signal, capture: true });

  signal.addEventListener("abort", () => {
    under();
    // back to the name it came with, unless another copy has it: the two would take each other's choice away
    if (!isTaken(given)) for (const input of inputs) input.name = given;
  });

  return {
    /** Which one is chosen, from 0. -1 as long as none is. */
    get index(): number {
      return checked();
    },
    /** What the chosen one stands for, as a form would send it. */
    get value(): string | undefined {
      return inputs[checked()]?.value;
    },
    /** Chooses another one. Nobody is told: a "change" comes only from a visitor. */
    select(index: number): void {
      const input = inputs[index];
      if (!input || signal.aborted) return;
      glide.look();
      if (input.checked) return;
      input.checked = true;
      glide.go(index);
    },
  };
});
