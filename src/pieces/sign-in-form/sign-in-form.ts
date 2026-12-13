import { createMount } from "../../core/runtime/index.ts";
import { mount as mountButton } from "../button/button.ts";
import { mountButtons } from "../button/inside.ts";
import { mountFields } from "../form-field/inside.ts";

export const defaults = {};

/** The form's `submit` is the browser's own, and comes only when both fields are filled in. Then tell the form how it goes. */
export const mount = createMount(defaults, ({ root, signal }) => {
  const password = root.querySelector<HTMLInputElement>('[name="password"]')!;
  const show = root.querySelector<HTMLElement>(".xpui-sign-in-form__show")!;
  mountButtons(root, signal);
  const fields = mountFields(root, signal);
  const { setWorking, done, reset } = mountButton(root.querySelector<HTMLElement>(".xpui-sign-in-form__send")!);

  function setShown(on: boolean): void {
    password.type = on ? "text" : "password";
    root.toggleAttribute("data-xpui-shows", on);
    show.setAttribute("aria-label", on ? "Hide password" : "Show password");
  }
  show.addEventListener("click", () => setShown(password.type === "password"), { signal });
  // a password manager saves only what is a password when the form goes
  root.addEventListener("submit", () => {
    setShown(false);
    fields[1]!.setWrong(); // what was said about the last try
  }, { signal, capture: true });
  // the browser sends it itself: a second press would send it again. Back on this page from the next one, it is ready
  const view = root.ownerDocument.defaultView!;
  view.addEventListener("submit", (event) => void (event.target === root && !event.defaultPrevented && setWorking(true)), { signal });
  view.addEventListener("pageshow", ({ persisted }) => void (persisted && reset()), { signal });
  signal.addEventListener("abort", () => setShown(false));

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
