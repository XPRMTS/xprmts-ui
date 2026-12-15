import { onReset, onReturn } from "../../behaviours/form-reset.ts";
import { createReveal } from "../../behaviours/reveal.ts";
import { createMount } from "../../core/runtime/index.ts";
import { mountButtons } from "../button/inside.ts";
import { mountFields } from "../form-field/inside.ts";

export const defaults = {};

/** How long the screen reader waits for the typing to rest before it hears how many rules are met. */
const SAID_AFTER_MS = 800;

/** Whether a password meets one rule. `min` is for the length. The password is looked at here and written nowhere. */
export function meets(rule: string, password: string, min = 0): boolean {
  if (rule === "length") return Array.from(password).length >= min;
  if (rule === "case") return /\p{Ll}/u.test(password) && /\p{Lu}/u.test(password);
  if (rule === "number") return /\p{Nd}/u.test(password);
  return false;
}

/**
 * The browser's own password field in our form field, with Show and Hide in it. For a new password the rules tick off as they are
 * met, and the browser's own check holds the form back until they all are. The letters of the password stay in the field: they
 * are in no element, no attribute, no event and no message of this piece.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const control = root.querySelector<HTMLInputElement>(".xpui-form-field__control")!;
  const show = root.querySelector<HTMLElement>(".xpui-password-field__show")!;
  const help = root.querySelector<HTMLElement>(".xpui-form-field__help > span");
  const said = root.querySelector<HTMLElement>('.xpui-password-field__rules > [role="status"]');
  const rules = Array.from(root.querySelectorAll<HTMLElement>("[data-xpui-rule]"));
  const steps = Array.from(root.querySelectorAll<HTMLElement>(".xpui-password-field__steps > span"));
  mountButtons(root, signal);
  const field = mountFields(root, signal)[0]!;
  const letters = createReveal({ root, motion, signal }, control, () => field.measure()); // the mark at the caret goes along
  const idleHelp = help?.textContent ?? "";
  let isHushed = false;
  let isCaps = false;
  let told = "";
  let timer: ReturnType<typeof setTimeout> | undefined;

  const mark = (on: Element, name: string, is: boolean): void => {
    if (on.hasAttribute(name) !== is) is ? on.setAttribute(name, "") : on.removeAttribute(name);
  };

  /** Looks at the rules once more, and tells the browser's own check what is still missing. */
  function update(): void {
    if (rules.length === 0) return;
    const value = control.value;
    let first: string | null = null;
    let count = 0;
    for (const [i, rule] of rules.entries()) {
      const is = meets(rule.getAttribute("data-xpui-rule") ?? "", value, Number(rule.getAttribute("data-xpui-min")) || 0);
      mark(rule, "data-xpui-met", is);
      if (steps[i]) mark(steps[i]!, "data-xpui-met", is);
      const state = rule.querySelector<HTMLElement>(".xpui-password-field__sr");
      if (state && state.textContent !== (is ? ", met" : ", not met yet")) state.textContent = is ? ", met" : ", not met yet";
      if (is) count++;
      else first ??= rule.getAttribute("data-xpui-fix");
    }
    // the browser's own check: the form is held back, and the sentence is the first thing still to do
    if (first) control.setAttribute("data-xpui-wrong", first);
    control.setCustomValidity?.(value && first ? first : "");
    clearTimeout(timer);
    if (said && !isHushed) timer = setTimeout(() => void tell(`${count} of ${rules.length} rules met`), SAID_AFTER_MS);
  }
  function tell(sentence: string): void {
    if (said && told !== sentence && control.value !== "") said.textContent = told = sentence;
  }

  function setShown(on: boolean, how?: "at once"): void {
    letters.set(on, how);
    mark(root, "data-xpui-shows", on);
    show.setAttribute("aria-label", on ? "Hide password" : "Show password");
  }
  show.addEventListener("click", () => setShown(!letters.shown), { signal });
  // whoever is typing goes on typing: a mouse or a finger on the button doesn't take the caret out of the field
  show.addEventListener("mousedown", (event) => void (root.ownerDocument.activeElement === control && event.preventDefault()), { signal });

  const caps = (event: KeyboardEvent): void => setCaps(event.getModifierState?.("CapsLock") === true);
  function setCaps(on: boolean): void {
    if (on === isCaps) return;
    isCaps = on;
    mark(root, "data-xpui-caps", on);
    if (help) help.textContent = on ? "Caps lock is on" : idleHelp; // the help is a live line: a screen reader hears it
  }
  control.addEventListener("keydown", caps, { signal });
  control.addEventListener("keyup", caps, { signal });
  control.addEventListener("blur", () => setCaps(false), { signal });

  control.addEventListener("input", () => {
    update();
    if (control.hasAttribute("aria-invalid") && control.validity.valid) field.setWrong(); // right now, and not only at the next letter
  }, { signal });
  control.addEventListener("change", update, { signal }); // a password manager that fills it in
  onReset(root, signal, () => [control], () => {
    setShown(false, "at once");
    update();
  });
  onReturn(root, signal, update);
  // a password manager saves only what is a password when the form goes
  root.addEventListener("submit", () => {
    setShown(false, "at once");
    field.setWrong(); // what was said about the last try
  }, { signal, capture: true });
  // who comes back with the back button finds the page as it was left, and it was left with the password on the screen
  root.ownerDocument.defaultView?.addEventListener("pagehide", () => setShown(false, "at once"), { signal });
  // nor does it stand there for whoever comes by while its owner is at something else
  root.ownerDocument.addEventListener("visibilitychange", () => void (root.ownerDocument.hidden && setShown(false, "at once")), { signal });
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    setShown(false, "at once");
  });
  update();

  return {
    setWrong: field.setWrong,
    check: field.check,
    measure: field.measure,
    setShown,
    get shown(): boolean {
      return letters.shown;
    },
    /** Looks at the rules again, after the value was set from a script. */
    update,
    /** For what plays by itself: the rules tick, and nobody who can't see it is told. */
    hush(on: boolean): void {
      isHushed = on;
      if (on) {
        clearTimeout(timer);
        if (said) said.textContent = told = "";
      }
    },
  };
});
