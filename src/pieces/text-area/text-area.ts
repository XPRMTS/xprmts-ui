import { onReset } from "../../behaviours/form-reset.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mountFields } from "../form-field/inside.ts";

export const defaults = { max: 280 };

/** How many characters are left when the counter speaks up: an eighth of the limit, and not fewer than ten. */
export const nearOf = (max: number): number => Math.min(max, Math.max(10, Math.ceil(max / 8)));

/** The characters that count: signs, not the halves of a sign that some letters are made of. A line break is one. */
export const lengthOf = (text: string): number => Array.from(text).length;

/** What the counter says, or nothing while it is calm. */
export function countOf(length: number, max: number): { readonly state?: "near" | "over"; readonly words: string; readonly left: number } {
  const left = max - length;
  if (left < 0) return { state: "over", words: `${-left} over`, left };
  if (left <= nearOf(max)) return { state: "near", words: `${left} left`, left };
  return { words: "", left };
}

/** The moments at which a screen reader is told: coming near, then 10, 5, 1 and none left, and going over. Typing between them is quiet. */
const bucketOf = ({ state, left }: ReturnType<typeof countOf>): string => (state === "over" ? "over" : state === undefined ? "" : left === 0 ? "0" : left <= 1 ? "1" : left <= 5 ? "5" : left <= 10 ? "10" : "near");

/**
 * The browser's own `textarea` in our form field. It grows with its text up to its tallest height and then scrolls, and the mark at
 * the caret goes with the caret in wrapped and scrolled text. The counter is not there until the limit is near. It never cuts:
 * past the limit the browser's own check holds the form back and says how many to take out.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const control = root.querySelector<HTMLTextAreaElement>(".xpui-form-field__control")!;
  const count = root.querySelector<HTMLElement>(".xpui-text-area__count")!;
  const said = root.querySelector<HTMLElement>(".xpui-text-area__said")!;
  const field = mountFields(root, signal)[0]!;
  const max = Number.isFinite(options.max) && options.max > 0 ? Math.floor(options.max) : defaults.max;
  const view = root.ownerDocument.defaultView!;
  let bucket = "";
  let isHushed = false;

  const mark = (on: Element, name: string, is: boolean): void => {
    if (on.hasAttribute(name) !== is) is ? on.setAttribute(name, "") : on.removeAttribute(name);
  };

  /** Where the height is, in pixels. It begins where the browser puts it. */
  const heights = createSprings({ root, motion, signal }, { height: 0 }, ({ height }) => {
    control.style.setProperty("height", `${height}px`);
    field.measure(); // the lower edge moves, and the mark with it
  });

  /** How high the text is, set out at its own width: the box is made as low as it may be for a moment, and put back at once. */
  function natural(): number {
    const kept = control.style.getPropertyValue("height");
    control.style.setProperty("height", "0px");
    const own = control.scrollHeight + (control.offsetHeight - control.clientHeight); // the text, and the border round it
    if (kept) control.style.setProperty("height", kept);
    else control.style.removeProperty("height");
    return own;
  }

  /** Makes the field as high as its text, between its least and its tallest. `atOnce` where nobody should see it move: a new width, a new face. */
  function grow(atOnce = false): void {
    const style = view.getComputedStyle(control);
    const [least, most] = [parseFloat(style.minHeight) || 0, parseFloat(style.maxHeight)];
    const own = natural();
    const isTall = Number.isFinite(most) && own > most;
    const target = Math.ceil(Math.max(least, Number.isFinite(most) ? Math.min(own, most) : own));
    mark(root, "data-xpui-scrolls", isTall);
    if (!isTall) control.scrollTop = 0; // the browser has scrolled to the caret before the box was higher: the words stay where they were
    if (atOnce || heights.now.height === 0) heights.set({ height: target });
    else heights.to({ height: target }, springs.settle, { height: 1 });
  }

  /** The counter, the sentence for the browser's own check, and what a screen reader is told. */
  function recount(): void {
    const counted = countOf(lengthOf(control.value), max);
    const { state, words, left } = counted;
    if (state) count.textContent = words; // while it goes out, it keeps its words
    if (state) root.setAttribute("data-xpui-count", state);
    else root.removeAttribute("data-xpui-count");
    const sentence = state === "over" ? `Take out ${-left} character${left === -1 ? "" : "s"}.` : "";
    if (sentence) control.setAttribute("data-xpui-wrong", sentence);
    control.setCustomValidity?.(sentence);
    const now = bucketOf(counted);
    if (now === bucket) return;
    bucket = now;
    if (isHushed) return;
    said.textContent = !now ? "" : state === "over" ? `${-left} over the limit` : `${left} left`;
  }

  control.addEventListener("input", () => {
    recount();
    grow();
    if (control.hasAttribute("aria-invalid")) field.setWrong(); // typing takes the sentence back, and leaving the field says it again
  }, { signal });
  control.addEventListener("change", () => (recount(), grow(true)), { signal }); // a browser that has filled it in
  onReset(root, signal, () => [control], () => (recount(), grow(true)));
  root.ownerDocument.fonts?.addEventListener?.("loadingdone", () => grow(true), { signal });
  // a new width wraps the text another way. Only the width counts: the height is ours
  if (view.ResizeObserver) {
    let width = control.offsetWidth;
    const size = new view.ResizeObserver(() => {
      if (control.offsetWidth === width) return;
      width = control.offsetWidth;
      grow(true);
    });
    size.observe(control);
    signal.addEventListener("abort", () => size.disconnect());
  }
  signal.addEventListener("abort", () => {
    control.style.removeProperty("height");
    root.removeAttribute("data-xpui-grows");
    root.removeAttribute("data-xpui-scrolls");
    root.removeAttribute("data-xpui-count");
  });

  root.setAttribute("data-xpui-grows", "");
  recount();
  grow(true);

  return {
    setWrong: field.setWrong,
    check: field.check,
    measure: field.measure,
    /** The browser's own limit for this copy, in characters. */
    max,
    /** Looks at the text again after a script has set it: the count, and the height. */
    update(): void {
      recount();
      grow();
    },
    /** For what plays by itself: what the counter says is not read out. */
    hush(on: boolean): void {
      isHushed = on;
      if (on) said.textContent = "";
    },
  };
});
