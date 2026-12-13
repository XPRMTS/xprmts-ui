import { attachCaret } from "../../behaviours/caret.ts";
import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/**
 * The browser checks, and the field says it in a sentence of ours. It complains when someone leaves what they have typed, or
 * sends the form. It takes it back as soon as it is right.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const control = root.querySelector<Control>(".xpui-form-field__control")!;
  const says = root.querySelector<HTMLElement>(".xpui-form-field__says")!;
  const help = control.getAttribute("aria-describedby");
  /** What the page said is wrong, such as a password that does not fit: only the page knows, so any change takes it back. */
  let isTold = false;

  const describe = (id: string | null): void => (id ? control.setAttribute("aria-describedby", id) : control.removeAttribute("aria-describedby"));

  /** Says what is wrong, or with nothing takes it back. */
  function setWrong(sentence?: string): void {
    isTold = sentence !== undefined;
    if (sentence !== undefined) {
      says.textContent = sentence;
      control.setAttribute("aria-invalid", "true");
      return describe(says.id);
    }
    control.removeAttribute("aria-invalid"); // the words stay where they are while they fade
    describe(help);
  }
  /** Asks the browser, and says what it found. */
  function check(): boolean {
    const { valid, valueMissing } = control.validity;
    setWrong(valid ? undefined : (control.getAttribute(valueMissing ? "data-xpui-missing" : "data-xpui-wrong") ?? control.validationMessage));
    isTold = false;
    return valid;
  }

  control.addEventListener("invalid", (event) => {
    event.preventDefault(); // ours instead of the browser's bubble, so the first one needs the focus from us
    check();
    const first = Array.from(control.form?.elements ?? [control]).find((one) => "validity" in one && !(one as Control).validity.valid && (one as Control).willValidate);
    if (first === control) control.focus();
  }, { signal });
  control.addEventListener("change", () => {
    if (control.inputMode === "email") control.value = control.value.trim(); // pasted with a space, as `type="email"` takes it off
    if (control.value !== "") check();
  }, { signal });
  control.addEventListener("input", () => void (control.hasAttribute("aria-invalid") && (isTold || control.validity.valid) && setWrong()), { signal });
  root.ownerDocument.addEventListener("reset", ({ target }) => void (target === control.form && setWrong()), { signal });
  signal.addEventListener("abort", () => setWrong());

  const caret = control.matches("input, textarea") ? attachCaret({ root, motion, signal }, control as HTMLInputElement | HTMLTextAreaElement) : undefined;

  return {
    setWrong,
    check,
    /** The caret's place has changed in a way the browser doesn't tell, such as another typeface: the edge measures again. */
    measure: (): void => caret?.measure(),
  };
});
