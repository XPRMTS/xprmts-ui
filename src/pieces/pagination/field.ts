import { attachCaret } from "../../behaviours/caret.ts";
import type { PieceContext } from "../../core/runtime/index.ts";

export interface FieldOptions {
  /** The words around the number. A press anywhere on them is a press on the field. */
  readonly words: HTMLElement;
  /** The number as plain text, which stands there without a script. */
  readonly text: HTMLElement;
  readonly name: string;
  readonly figures: number;
  /** The number to show while nobody types, and the highest there is. */
  page(): number;
  pages(): number;
  /** Someone types this number, or there is none. */
  look(to: number | undefined): void;
  /** They want to go there. `byThumb`: no keyboard needs to find its place again. */
  go(to: number, byThumb: boolean): void;
}

export interface Field {
  /** Shows the page, unless someone is typing. */
  show(): void;
  /** Another number of pages. Where some of them can't be reached, the number is only text: a field would promise any of them. */
  fit(name: string, figures: number, isAny: boolean): void;
}

/**
 * The number in "Page 90 of 200" as something to type in. Enter goes, Escape or leaving takes it back. The keyboard with
 * figures on an iPhone has no Enter, only "Done" above it: there, closing the keyboard goes, and a tap anywhere else takes
 * it back.
 */
export function createField({ words, text, name, figures, page, pages, look, go }: FieldOptions, context: Pick<PieceContext<object>, "root" | "motion" | "signal">): Field {
  const { signal } = context;
  const field = words.ownerDocument.createElement("input");
  let isTyping = false;
  let isFresh = false; // the press that came in: its end would put the cursor in and take the selection away
  let isTapped = false; // by a finger, and no other press since. One that became a scroll is none
  let most = figures;
  for (const [key, value] of Object.entries({ type: "text", inputmode: "numeric", pattern: "[0-9]*", enterkeyhint: "go", autocomplete: "off", class: "xpui-pagination__field" })) field.setAttribute(key, value);

  const show = (): void => {
    if (!isTyping) field.value = String(page());
  };
  const fit = (its: string, figures: number, isAny: boolean): void => {
    field.hidden = !isAny;
    text.hidden = isAny;
    field.setAttribute("aria-label", its);
    most = figures;
    show();
  };

  function finish(isGoing: boolean): void {
    const to = Number(field.value);
    isTyping = false;
    if (isGoing && to > 0) go(to, isTapped);
    else look(undefined);
    show();
  }

  const on = <Type extends keyof HTMLElementEventMap>(type: Type, then: (event: HTMLElementEventMap[Type]) => void): void => field.addEventListener(type, then, { signal });
  on("focus", () => {
    isTyping = isFresh = true;
    field.select();
  });
  on("mouseup", (event) => {
    if (isFresh) event.preventDefault();
    isFresh = false;
  });
  on("input", () => {
    isTyping = true;
    const clean = field.value.replace(/\D/g, "").slice(0, most); // not maxlength: it would cut "page 12" before this
    if (clean !== field.value) field.value = clean;
    look(Number(clean) || undefined);
  });
  on("keydown", (event) => {
    const step = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (event.isComposing || (step === undefined && event.key !== "Enter" && event.key !== "Escape")) return;
    event.preventDefault();
    if (step !== undefined) {
      const to = Math.max(1, Math.min(pages(), (Number(field.value) || page()) + step));
      isTyping = true;
      look(to);
      field.value = String(to);
    } else {
      finish(event.key === "Enter");
      if (event.key === "Escape") field.select();
      else if (isTapped) field.blur(); // and the keyboard goes
    }
  });
  on("blur", ({ relatedTarget }) => {
    const isStillThere = (field.getRootNode() as Document).activeElement === field; // only the window was left
    if (isTyping && !isStillThere) finish(isTapped && relatedTarget === null && Number(field.value) !== page());
  });

  const isOn = (event: PointerEvent): boolean => event.composedPath().includes(words);
  // a mouse takes the focus when it goes down, a finger only when it is lifted: until then it may be a scroll
  words.ownerDocument.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch") isTapped = false;
    else if (isOn(event)) isTapped = true;
  }, { signal, capture: true });
  words.ownerDocument.addEventListener("pointerup", (event) => {
    if (!isOn(event)) isTapped = false;
  }, { signal, capture: true });
  words.addEventListener("click", ({ target }) => target !== field && field.focus(), { signal });

  text.after(field);
  fit(name, figures, true);
  attachCaret(context, field, { line: "outline" });
  signal.addEventListener("abort", () => {
    field.remove();
    text.hidden = false;
  });
  return { show, fit };
}
