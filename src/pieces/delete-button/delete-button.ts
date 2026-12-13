import { createMount } from "../../core/runtime/index.ts";
import { mount as mountButton } from "../button/button.ts";

export const defaults = {
  /** Milliseconds that the question stands before the button goes back by itself. */
  askMs: 4000,
};

/** The second half of a double click is not an answer: nobody has read the question yet. */
const READ_MS = 500;

/**
 * The first press asks, in the same place, and goes no further: only the second one is a `click` for the page. Moving away,
 * Escape or a few seconds put it back.
 */
export const mount = createMount(defaults, ({ root, options, signal }) => {
  const button = root.querySelector<HTMLElement>(".xpui-delete-button__button")!;
  const said = root.querySelector<HTMLElement>(".xpui-delete-button__said")!;
  const { setWorking, done, fail, reset, destroy } = mountButton(button);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let askedAt: number | undefined;

  function back(): void {
    clearTimeout(timer);
    askedAt = undefined;
    root.removeAttribute("data-xpui-asks");
    said.textContent = "";
  }
  function ask(now: number): void {
    askedAt = now;
    reset(); // "Try again" would stand in front of the question
    root.setAttribute("data-xpui-asks", "");
    said.textContent = `${root.querySelector(".xpui-delete-button__ask")!.textContent} Press again to do it.`;
    timer = setTimeout(back, options.askMs);
  }

  root.addEventListener("click", (press) => {
    if (button.getAttribute("aria-disabled") === "true") return; // it is at work, and refuses by itself
    if (askedAt !== undefined && press.timeStamp - askedAt >= READ_MS) return back();
    press.preventDefault();
    press.stopImmediatePropagation();
    if (askedAt === undefined) ask(press.timeStamp);
    else askedAt = press.timeStamp; // someone who keeps pressing is not reading either
  }, { signal, capture: true });
  root.addEventListener("keydown", (key) => {
    if (key.key === "Escape" && askedAt !== undefined) {
      key.stopPropagation(); // the dialog around it stays open
      key.preventDefault(); // and so does the browser's own
      back();
    } else if (key.repeat && key.key === "Enter") key.preventDefault(); // a key that is held down answers nothing
  }, { signal });
  // a finger that lifts has not moved away
  root.addEventListener("pointerleave", ({ pointerType }) => void (pointerType === "mouse" && back()), { signal });
  root.addEventListener("focusout", back, { signal });
  signal.addEventListener("abort", () => {
    back();
    destroy();
  });

  /** The button's own calls, for the work after the second press. */
  return { setWorking, done, fail, reset };
});
