import { createReveal } from "../../behaviours/reveal.ts";
import { createMount } from "../../core/runtime/index.ts";
import { mount as mountButton } from "../button/button.ts";
import { mountButtons } from "../button/inside.ts";
import { mountFields } from "../form-field/inside.ts";

export const defaults = {};

/** The form's `submit` is the browser's own, and comes only when both fields are filled in. Then tell the form how it goes. */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const password = root.querySelector<HTMLInputElement>('[name="password"]')!;
  const show = root.querySelector<HTMLElement>(".xpui-sign-in-form__show")!;
  mountButtons(root, signal);
  const fields = mountFields(root, signal);
  const { setWorking, done, reset } = mountButton(root.querySelector<HTMLElement>(".xpui-sign-in-form__send")!);

  const letters = createReveal({ root, motion, signal }, password, () => (fields[1] as { measure?(): void }).measure?.()); // the mark at the caret goes along

  function setShown(on: boolean, how?: "at once"): void {
    letters.set(on, how);
    root.toggleAttribute("data-xpui-shows", on);
    show.setAttribute("aria-label", on ? "Hide password" : "Show password");
  }
  show.addEventListener("click", () => setShown(!letters.shown), { signal });
  // whoever is typing goes on typing: a mouse or a finger on the button doesn't take the caret out of the field
  show.addEventListener("mousedown", (event) => void (root.ownerDocument.activeElement === password && event.preventDefault()), { signal });
  // a password manager saves only what is a password when the form goes
  root.addEventListener("submit", () => {
    setShown(false, "at once");
    fields[1]!.setWrong(); // what was said about the last try
  }, { signal, capture: true });
  // a script that sends it with `form.submit()` fires no such event. `formdata` would come, and comes as well for a page that only reads the form
  const form = root as HTMLFormElement;
  function submit(this: HTMLFormElement): void {
    setShown(false, "at once");
    (Object.getPrototypeOf(this) as HTMLFormElement).submit.call(this); // what would have run without ours: the browser's, or that of a class of the page
  }
  // one of the page's own stays, and so does a control with the name "submit", which stands in its place
  if (!Object.hasOwn(form, "submit") && typeof form.submit === "function") form.submit = submit;
  signal.addEventListener("abort", () => void (form.submit === submit && Reflect.deleteProperty(form, "submit")));

  // the browser sends it itself: a second press would send it again. Back on this page from the next one, it is ready
  const view = root.ownerDocument.defaultView!;
  view.addEventListener("submit", (event) => void (event.target === root && !event.defaultPrevented && setWorking(true)), { signal });
  // who comes back with the back button finds the page as it was left, and it was left with the password on the screen
  view.addEventListener("pagehide", () => setShown(false, "at once"), { signal });
  // nor does it stand there for whoever comes by while its owner is at something else
  root.ownerDocument.addEventListener("visibilitychange", () => void (root.ownerDocument.hidden && setShown(false, "at once")), { signal });
  view.addEventListener("pageshow", ({ persisted }) => void (persisted && reset()), { signal });
  signal.addEventListener("abort", () => setShown(false, "at once"));

  return {
    setWorking,
    done,
    /** It did not work: the button is ready again, and the sentence stands under the password, where the next try begins. */
    fail(sentence = "That did not work. Please try again."): void {
      reset();
      fields[1]!.setWrong(sentence);
    },
    /** As if nobody had sent it. What was typed stays. */
    reset(): void {
      reset();
      fields[1]!.setWrong();
    },
  };
});
