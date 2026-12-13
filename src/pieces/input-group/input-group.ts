import { attachCaret } from "../../behaviours/caret.ts";
import { createCopies } from "../../behaviours/copies.ts";
import { createMount } from "../../core/runtime/index.ts";
import { mount as mountButton } from "../button/button.ts";

export const defaults = {
  /** Milliseconds that "Copied" stays. */
  holdMs: 1400,
};

/**
 * The box is the field: its edge, its ring and the marker at the caret are the form field's, drawn round the parts and the
 * text together. A button on the end copies what is in the field, with the copy button's own movement.
 */
export const mount = createMount(defaults, ({ root, options: { holdMs }, motion, signal }) => {
  const input = root.querySelector<HTMLInputElement>(".xpui-input-group__input")!;
  const button = root.querySelector<HTMLElement>(".xpui-input-group__button");
  const caret = attachCaret({ root, motion, signal }, input, { box: root.querySelector<HTMLElement>(".xpui-input-group__box")! });
  if (!button) return { measure: (): void => caret.measure() };

  const shows = mountButton(button, { holdMs });
  signal.addEventListener("abort", shows.destroy);
  const { copy } = createCopies({ root, motion, signal }, {
    button, shows, holdMs,
    text: () => input.value,
    said: root.querySelector(".xpui-input-group__said"),
    words: { copied: "Copied", refused: "Not copied. The text is selected, so you can copy it yourself." },
    refused: () => (input.focus(), input.select()),
  });
  return { copy, measure: (): void => caret.measure() };
});
