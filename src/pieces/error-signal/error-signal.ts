import { onReturn } from "../../behaviours/form-reset.ts";
import { createMount } from "../../core/runtime/index.ts";
import { mount as mountButton } from "../button/button.ts";
import { mountButtons } from "../button/inside.ts";
import { mountFields } from "../form-field/inside.ts";

export const defaults = {};


/**
 * Fields that say what is wrong, the browser's way or the page's. Each time one says it, its edge dips once: the light drops
 * for one beat and comes back as it will stay, and the sentence arrives with it. The fields are the form field's own.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const fields = mountFields(root, signal);
  mountButtons(root, signal);
  /** The button is the page's choice: without it these calls do nothing. */
  const button = root.querySelector<HTMLElement>(".xpui-error-signal__send");
  const send = button && mountButton(button);

  for (const { root: field } of fields) {
    const control = field.querySelector<HTMLElement>(".xpui-form-field__control")!;
    const says = field.querySelector<HTMLElement>(".xpui-form-field__says")!;
    // every sentence is written with the control tied to it, also the same one again: the browser tells that, not the text
    const watch = new MutationObserver(() => {
      if (control.getAttribute("aria-describedby") !== says.id || motion.reduced || field.checkVisibility?.() === false) return; // hidden: no animation would end it
      // one dip for each, never two on top of each other: another name for the same animation makes it begin anew, with no reading of the page between
      field.setAttribute("data-xpui-dip", field.getAttribute("data-xpui-dip") === "a" ? "b" : "a");
    });
    watch.observe(control, { attributeFilter: ["aria-describedby"] });
    // only the dip that is under way ends it: the one that a newer sentence has just replaced is cancelled, and that is not the end
    for (const end of ["animationend", "animationcancel"]) field.addEventListener(end, (event) => void ((event as AnimationEvent).animationName === `xpui-error-signal-dip-${field.getAttribute("data-xpui-dip")}` && field.removeAttribute("data-xpui-dip")), { signal });
    signal.addEventListener("abort", () => (watch.disconnect(), field.removeAttribute("data-xpui-dip")));
  }

  const named = (name: string): (typeof fields)[number] => {
    const found = fields.find(({ root: field }) => field.querySelector<HTMLInputElement>(".xpui-form-field__control")?.name === name);
    if (!found) throw new RangeError(`There is no field named "${name}"`);
    return found;
  };
  const clear = (): void => fields.forEach((field) => field.setWrong());

  // what was said about the last try goes with the next one. `submit` comes only when the browser finds every field in order
  root.addEventListener("submit", clear, { signal, capture: true });
  // the browser may have filled the fields in again: a flag stays only if it is still right
  onReturn(root, signal, () => fields.forEach((field) => field.root.querySelector("[aria-invalid]") && field.check()));

  return {
    setWorking: (on: boolean, known?: number): void => send?.setWorking(on, known),
    done: (): void => send?.done(),
    /** The field with that `name` says what only the page knows, with its dip. The next change in it takes it back. Without a sentence it is taken back now. */
    setError: (name: string, sentence?: string): void => named(name).setWrong(sentence || undefined),
    /** After a script has set the value of that field: asks the browser again, and says what it finds. Gives whether it is in order. */
    check: (name: string): boolean => named(name).check(),
    /** It did not work: the button is ready again, and the sentence stands under that field. */
    fail(name: string, sentence = "That did not work. Please try again."): void {
      send?.reset();
      named(name).setWrong(sentence);
    },
    /** As if nobody had sent it. What was typed stays. */
    reset(): void {
      send?.reset();
      clear();
    },
  };
});
