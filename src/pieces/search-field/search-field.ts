import { onReset } from "../../behaviours/form-reset.ts";
import { createMount } from "../../core/runtime/index.ts";
import { mountButtons } from "../button/inside.ts";
import { mountFields } from "../form-field/inside.ts";

export const defaults = {};

/** What the line below says about the results. */
export function resultsIn(count: number): string {
  if (!Number.isFinite(count) || count < 0) return "";
  return count === 0 ? "No results" : count === 1 ? "1 result" : `${Math.floor(count).toLocaleString()} results`;
}

/**
 * The browser's own search field in a form. Clear and Escape empty it and keep the focus in it. The results are the page's own:
 * it says that they are on their way with `setWaiting`, and how many there are with `setResults`, and the line below the field
 * says it to a screen reader as well.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const control = root.querySelector<HTMLInputElement>(".xpui-form-field__control")!;
  const clearing = root.querySelector<HTMLElement>(".xpui-search-field__clear")!;
  const help = root.querySelector<HTMLElement>(".xpui-form-field__help > span")!;
  mountButtons(root, signal);
  const field = mountFields(root, signal)[0]!;
  const idle = help.textContent ?? "";
  let found = "";
  let isWaiting = false;

  const mark = (on: Element, name: string, is: boolean): void => {
    if (on.hasAttribute(name) !== is) is ? on.setAttribute(name, "") : on.removeAttribute(name);
  };
  /** The words only change when they are others: a screen reader hears each write. */
  function say(text: string): void {
    if (help.textContent !== text) help.textContent = text;
  }
  function look(): void {
    const isEmpty = control.value === "";
    mark(clearing, "inert", isEmpty); // nothing to clear, nothing to reach
    if (isEmpty) {
      found = "";
      setWaiting(false);
    }
    say(isEmpty ? idle : found || idle);
  }
  /** The glass breathes only where movement is welcome. */
  function breathe(): void {
    mark(root, "data-xpui-breathes", isWaiting && !motion.reduced);
  }
  function setWaiting(on: boolean): void {
    isWaiting = on && control.value !== "";
    mark(root, "data-xpui-waiting", isWaiting);
    breathe();
  }
  motion.onChange(breathe);

  /** Empties it, tells the page as typing would, and keeps the caret in the field. */
  function clear(): void {
    if (control.value === "") return;
    control.value = "";
    control.dispatchEvent(new Event("input", { bubbles: true }));
    control.focus();
    field.measure();
  }

  control.addEventListener("input", look, { signal });
  control.addEventListener("change", look, { signal }); // a browser that has filled it in
  control.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || control.value === "") return;
    event.preventDefault();
    event.stopPropagation(); // the first Escape empties it; a dialog around it waits for the second
    clear();
  }, { signal });
  clearing.addEventListener("click", clear, { signal });
  // whoever is typing goes on typing: a mouse or a finger on the button doesn't take the caret out of the field
  clearing.addEventListener("mousedown", (event) => void (root.ownerDocument.activeElement === control && event.preventDefault()), { signal });
  onReset(root, signal, () => [control], look); // the form has put it back
  look();

  return {
    setWrong: field.setWrong,
    check: field.check,
    measure: field.measure,
    clear,
    setWaiting,
    /** The results have come: the line below says how many, and the glass settles. */
    setResults(count: number): void {
      setWaiting(false);
      found = control.value === "" ? "" : resultsIn(count);
      say(found || idle);
    },
    /** For what plays by itself: what comes is not read out. */
    hush(on: boolean): void {
      if (on) help.setAttribute("aria-live", "off");
      else help.removeAttribute("aria-live");
    },
  };
});
