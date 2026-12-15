import { watchSeen } from "../../behaviours/seen.ts";
import { createMount } from "../../core/runtime/index.ts";
import { times } from "../../tokens/motion.ts";

export const defaults = {};

/** How long the shapes go on breathing after the last value is in: the values need that long to fade in. */
const LINGER_MS = times.tint * 2;

/**
 * What is known stands there at once, and each value that is not here yet is a quiet shape as wide as what usually comes.
 * `put` brings a value in at the same place, and nothing around it moves. A screen reader hears "Loading" once, and the shapes
 * and the page's own values are not read one by one.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const holes = Array.from(root.querySelectorAll<HTMLElement>(".xpui-loading-placeholder__hole"));
  const said = root.querySelector<HTMLElement>(".xpui-loading-placeholder__said");
  let isSeen = true;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const mark = (on: Element, name: string, is: boolean): void => {
    if (on.hasAttribute(name) !== is) is ? on.setAttribute(name, "") : on.removeAttribute(name);
  };
  const isFull = (): boolean => holes.every((hole) => hole.hasAttribute("data-xpui-full"));

  /** Breathing is for someone who looks and who has not asked for stillness. */
  function breathe(): void {
    clearTimeout(timer);
    if (!isSeen || motion.reduced) return mark(root, "data-xpui-breathes", false);
    if (!isFull()) return mark(root, "data-xpui-breathes", true);
    timer = setTimeout(() => mark(root, "data-xpui-breathes", false), LINGER_MS); // the last shape goes out on its own movement
  }
  function settle(): void {
    const full = isFull();
    if (full) root.removeAttribute("aria-busy");
    else root.setAttribute("aria-busy", "true");
    const words = full ? "" : "Loading";
    if (said && said.textContent !== words) said.textContent = words;
    breathe();
  }

  motion.onChange(breathe);
  watchSeen(root, signal, (seen) => {
    isSeen = seen;
    breathe();
  });
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    root.removeAttribute("data-xpui-breathes");
  });
  settle();

  /** Brings the value in at the place of the `at`th shape. An empty text takes it out again. */
  function put(at: number, text: string): void {
    const hole = holes[at];
    const got = hole?.querySelector<HTMLElement>(".xpui-loading-placeholder__got");
    if (!hole || !got) return;
    got.textContent = text;
    hole.style.setProperty("--xpui-loading-placeholder-t", `${got.offsetWidth}px`); // how wide the value is: the bar closes in on exactly that
    mark(hole, "data-xpui-full", text !== "");
    settle();
  }

  return {
    put,
    /** Brings all of them in, in their order. */
    fill(texts: readonly string[]): void {
      for (const [i, text] of texts.entries()) put(i, text);
    },
    /** Takes every value out again: the shapes are back, and the page may say "Loading" again. */
    wipe(): void {
      for (const [i] of holes.entries()) put(i, "");
    },
    get isFull(): boolean {
      return isFull();
    },
  };
});
