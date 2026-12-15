import { attachCaret } from "../../behaviours/caret.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { clean, gapAt, verdict } from "./words.ts";

/** What is said when a save does not work, and when there is nothing to save. Written on the root as `data-xpui-failed` and `data-xpui-empty`. */
export const defaults = { failed: "That did not save. What you wrote is still here.", empty: "Write something first." };

/**
 * On the root when the words are to be saved: `detail.value` is what was written. Give `detail.until` the promise of your own
 * save, and the field waits for it; a promise that fails keeps the field open with what was written, and says so.
 */
export const SAVE = "xpui-edit-in-place-save";
/** On the root once the new words stand: `detail.value`. */
export const CHANGE = "xpui-edit-in-place-change";

const GROW = "--xpui-edit-in-place-grow";
const WIDTH = "--xpui-edit-in-place-words";
/** In px, so that the surface lands with less than half a pixel to go. */
const GROW_PX = 12;

/**
 * Words that become a field when they are pressed. The words stay where they are, to the pixel: the surface grows out around
 * them, and the marker stands where they were pressed. Enter saves, Escape brings the old words back, leaving saves.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const words = root.querySelector<HTMLElement>(".xpui-edit-in-place__words")!;
  const input = root.querySelector<HTMLInputElement>(".xpui-edit-in-place__field")!;
  const mirror = root.querySelector<HTMLElement>(".xpui-edit-in-place__mirror")!;
  const says = root.querySelector<HTMLElement>(".xpui-edit-in-place__words-says")!;
  const page = root.ownerDocument;
  const view = page.defaultView!;

  const first = clean(words.textContent ?? "");
  let was = first;
  let state: "closed" | "open" | "saving" | "closing" = "closed";
  /** A save that failed holds the field open until Enter or Escape. Leaving does not try again by itself. */
  let failedSave = false;

  const grows = createSprings({ root, motion, signal }, { grow: 0 }, ({ grow }) => {
    root.style.setProperty(GROW, String(grow));
    if (state === "closing" && grow < 0.004) {
      state = "closed";
      input.setAttribute("hidden", "");
      root.removeAttribute("data-xpui-closing");
    }
  });

  /** Where in the words a press at `clientX` is: the nearest gap between two letters. */
  root.style.setProperty(GROW, "0");

  function gapUnder(clientX: number): number {
    if (view.getComputedStyle(words).direction === "rtl") return was.length;
    const widths: number[] = [];
    for (let i = 0; i <= was.length; i++) {
      mirror.textContent = was.slice(0, i);
      widths.push(mirror.getBoundingClientRect().width);
    }
    mirror.textContent = "";
    return gapAt(widths, clientX - words.getBoundingClientRect().left);
  }

  function setWrong(message = ""): void {
    if (!message) failedSave = false;
    says.textContent = message;
    if (message) {
      root.setAttribute("data-xpui-wrong", "");
      input.setAttribute("aria-invalid", "true");
    } else {
      root.removeAttribute("data-xpui-wrong");
      input.removeAttribute("aria-invalid");
    }
  }

  function edit(at?: number, focus = true): void {
    if (state === "open" || state === "saving") return;
    state = "open";
    root.setAttribute("data-xpui-open", "");
    root.removeAttribute("data-xpui-closing");
    root.style.setProperty(WIDTH, `${words.offsetWidth}px`);
    input.removeAttribute("hidden");
    input.readOnly = false;
    input.value = was;
    setWrong();
    grows.to({ grow: 1 }, springs.settle, { grow: GROW_PX });
    if (!focus) return;
    input.focus({ preventScroll: true });
    const place = Math.min(at ?? was.length, was.length);
    input.setSelectionRange(place, place);
  }

  /** The surface closes back into the words. */
  function close(refocus: boolean): void {
    if (state === "closed" || state === "closing") return;
    const hadFocus = page.activeElement === input;
    state = "closing";
    input.readOnly = true;
    input.removeAttribute("aria-busy");
    root.removeAttribute("data-xpui-saving");
    root.removeAttribute("data-xpui-open");
    root.setAttribute("data-xpui-closing", "");
    setWrong();
    words.textContent = was;
    if (refocus && hadFocus) words.focus({ preventScroll: true });
    grows.to({ grow: 0 }, springs.settle, { grow: GROW_PX });
  }

  function done(written: string): void {
    was = written;
    root.dispatchEvent(new CustomEvent(CHANGE, { bubbles: true, detail: { value: written } }));
    close(true);
  }

  function fail(message: string): void {
    state = "open";
    input.readOnly = false;
    input.removeAttribute("aria-busy");
    root.removeAttribute("data-xpui-saving");
    setWrong(message);
    failedSave = true;
    input.focus({ preventScroll: true });
    caret.measure(); // the marker comes back where it was
  }

  /** Enter or leaving. */
  function save(leaving: boolean): void {
    if (state !== "open") return;
    const found = verdict(input.value, was);
    if (found === "empty") {
      if (leaving) return close(false); // nobody is told off for walking away: the old words come back
      return setWrong(options.empty);
    }
    const written = clean(input.value);
    if (found === "same") return close(!leaving);
    let waits: Promise<unknown> | undefined;
    root.dispatchEvent(new CustomEvent(SAVE, { bubbles: true, detail: { value: written, until: (promise: Promise<unknown>): void => void (waits = promise) } }));
    if (!waits) return done(written);
    state = "saving";
    input.readOnly = true;
    input.setAttribute("aria-busy", "true");
    root.setAttribute("data-xpui-saving", "");
    waits.then(
      () => void (state === "saving" && done(written)),
      () => void (state === "saving" && fail(options.failed)),
    );
  }

  function cancel(): void {
    if (state === "open") close(true);
  }

  // the press: a mouse takes the field at once and the marker stands where it went down; a finger and the keyboard open it on the click
  words.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || event.pointerType === "touch") return;
    edit(gapUnder(event.clientX));
  }, { signal });
  words.addEventListener("mousedown", (event) => void (state !== "closed" && event.preventDefault()), { signal });
  words.addEventListener("click", (event) => void (state === "closed" || state === "closing" ? edit(event.detail === 0 ? undefined : gapUnder(event.clientX)) : undefined), { signal });

  input.addEventListener("input", () => void (input.hasAttribute("aria-invalid") && setWrong()), { signal });
  input.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      save(false);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation(); // a dialog around it stays open
      cancel();
    }
  }, { signal });
  input.addEventListener("blur", () => void (state === "open" && !failedSave && save(true)), { signal });

  const caret = attachCaret({ root, motion, signal }, input);

  return {
    /** The words as they stand. */
    value: (): string => was,
    /** Opens it, as a press does. `false`: without the focus, as a demonstration does it. */
    edit: (focus = true): void => edit(undefined, focus),
    /** What is written in the field now, for a page that writes into it. */
    draft(text: string): void {
      if (state !== "open") return;
      input.value = text;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      caret.measure();
    },
    /** As Enter does. */
    save: (): void => save(false),
    /** As Escape does. */
    cancel,
    /** Other words, at once and without a save. */
    set(next: string): void {
      was = clean(next);
      words.textContent = was;
    },
    /** The first words again, and the field closed. */
    reset(): void {
      if (state === "open" || state === "saving") {
        state = "open";
        close(false);
      }
      was = first;
      words.textContent = first;
    },
  };
});
