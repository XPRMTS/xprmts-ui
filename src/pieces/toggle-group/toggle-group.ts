import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

/** A hand at rest still moves a pointer by this many px. */
const STILL = 3;

/**
 * Several switches in a row: real checkboxes, so a form, the keyboard and a screen reader need nothing from here, and the
 * stylesheet does every movement. This lets a page read and set them, and keeps the tint of a pointer away from a switch that was
 * just put off under it: that would look as if it had not gone off all the way.
 */
export const mount = createMount(defaults, ({ root, signal }) => {
  const inputs = [...root.querySelectorAll<HTMLInputElement>(".xpui-toggle-group__input")];
  let rests: { readonly item: Element; readonly x: number; readonly y: number } | undefined;

  function goOn(): void {
    rests?.item.removeAttribute("data-xpui-rests");
    rests = undefined;
  }
  // `detail` is 0 from the keyboard
  root.addEventListener("click", ({ target, detail, clientX: x, clientY: y }) => {
    const input = inputs.find((one) => one === target);
    if (!input || detail === 0) return;
    goOn();
    if (input.checked) return;
    rests = { item: input.closest(".xpui-toggle-group__item")!, x, y };
    rests.item.setAttribute("data-xpui-rests", "");
  }, { signal });
  root.addEventListener("pointermove", ({ target, clientX, clientY }) => {
    if (rests && (!rests.item.contains(target as Element) || Math.hypot(clientX - rests.x, clientY - rests.y) > STILL)) goOn();
  }, { signal });
  root.addEventListener("pointerleave", goOn, { signal });
  signal.addEventListener("abort", goOn);

  return {
    /** The values that are on, in their order. */
    values: (): string[] => inputs.filter(({ checked }) => checked).map(({ value }) => value),
    /** Puts exactly these on, with the same movement. It tells nobody: the page knows. */
    set(values: readonly string[]): void {
      if (!signal.aborted) for (const input of inputs) input.checked = values.includes(input.value);
    },
  };
});
