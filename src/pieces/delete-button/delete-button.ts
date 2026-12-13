import { createMount } from "../../core/runtime/index.ts";
import { mount as mountButton } from "../button/button.ts";
import { createGoing } from "./going.ts";

/** On the button, once the thing around it is off the page. It bubbles: the moment for the page to remove its own element. */
export const GONE = "xpui-delete-button-gone";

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
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const button = root.querySelector<HTMLElement>(".xpui-delete-button__button")!;
  const said = root.querySelector<HTMLElement>(".xpui-delete-button__said")!;
  const { setWorking, done, fail, reset, destroy } = mountButton(button);
  /** What is deleted, as the page has marked it. Without one the button says "Deleted" and nothing else changes. */
  const thing = root.closest<HTMLElement>("[data-xpui-thing]");
  const going = thing && createGoing({ root, motion, signal }, thing, root.querySelector(".xpui-button__done")?.textContent ?? "");
  let isGoing = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let askedAt: number | undefined;

  /** The question has its answer. It stays until the work is to be seen, so that "Delete" never shows again in between. */
  let isAnswered = false;

  function settle(): void {
    isAnswered = false;
    root.removeAttribute("data-xpui-asks");
  }
  function back(): void {
    clearTimeout(timer);
    askedAt = undefined;
    said.textContent = "";
    if (!isAnswered) settle();
  }
  function ask(now: number): void {
    askedAt = now;
    settle();
    reset(); // "Try again" would stand in front of the question
    root.setAttribute("data-xpui-asks", "");
    said.textContent = `${root.querySelector(".xpui-delete-button__ask")!.textContent} Press again to do it.`;
    timer = setTimeout(back, options.askMs);
  }

  async function go(): Promise<void> {
    if (!going) {
      settle();
      return done();
    }
    if (isGoing) return;
    isGoing = true;
    if (!(await going.go())) return;
    settle();
    root.dispatchEvent(new CustomEvent(GONE, { bubbles: true, detail: { thing } }));
  }
  function stay(): void {
    if (isGoing) going!.back();
    isGoing = false;
    settle();
    reset();
  }

  root.addEventListener("click", (press) => {
    if (isGoing) return void (press.preventDefault(), press.stopImmediatePropagation()); // answered: it is on its way out
    if (button.getAttribute("aria-disabled") === "true") return; // it is at work, and refuses by itself
    if (askedAt !== undefined && press.timeStamp - askedAt >= READ_MS) {
      isAnswered = true;
      back();
      // the page hears of it now. One that does nothing has nothing to wait for
      setTimeout(() => void (isAnswered && button.getAttribute("aria-busy") !== "true" && !isGoing && settle()));
      return;
    }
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
    settle();
    if (isGoing && !thing!.hasAttribute("hidden")) going!.back();
    destroy();
  });

  return {
    /** The work after the second press has begun. */
    setWorking(...how: Parameters<typeof setWorking>): void {
      setWorking(...how);
      if (!how[0]) settle();
    },
    /** It is deleted. The thing around the button goes, and then `xpui-delete-button-gone` comes. */
    done: (): void => void go(),
    /** It is not, and everything stays where it is. */
    fail(): void {
      settle();
      fail();
    },
    /** As if nobody had asked. A thing that has gone is there again. */
    reset: stay,
  };
});
