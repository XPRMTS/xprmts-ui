import { createMount } from "../../core/runtime/index.ts";
import { mountFields } from "../form-field/inside.ts";

export const defaults = {};

type Input = HTMLInputElement;

/**
 * The browser's own input in our form field. The check, the sentence and the marker at the caret are the form field's. This adds
 * what a kind needs: a number, an address or a phone number pasted with a space before or after it is taken as it is meant.
 */
export const mount = createMount(defaults, ({ root, signal }) => {
  const field = mountFields(root, signal)[0]!;
  const control = root.querySelector<Input>(".xpui-form-field__control")!;
  const wrong = root.querySelector<HTMLElement>(".xpui-form-field__wrong");

  control.addEventListener("change", () => {
    // only a kind that has a keyboard of its own, never free text: there a space may be meant
    if (control.inputMode !== "" && control.value !== control.value.trim()) control.value = control.value.trim();
  }, { signal });

  return {
    setWrong: field.setWrong,
    check: field.check,
    measure: field.measure,
    /**
     * For what plays by itself: while it is on, a sentence that comes is not read out. Nobody has asked for it, and a screen reader
     * has no business hearing a mistake that nobody made.
     */
    hush(on: boolean): void {
      wrong?.setAttribute("aria-live", on ? "off" : "polite");
    },
  };
});
