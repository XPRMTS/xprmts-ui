import { createCopyAction } from "./copy-action.ts";
import type { PieceContext } from "../core/runtime/index.ts";
import { defineSpring } from "../core/spring.ts";
import { springs } from "../tokens/motion.ts";
import { createSprings } from "./springs.ts";

/** "Failed" stays long enough to be read, and then the button is itself again. */
export const REFUSED_MS = 4000;
/** The sheets come together as fast as the button fills. */
const landing = defineSpring(484, 1);

export interface CopiesSetup {
  /** One of our buttons, with the class `xpui-copies` and words for `done` and `failed`. */
  readonly button: HTMLElement;
  /** That button's own calls. */
  readonly shows: { done(): void; fail(): void; reset(): void };
  /** What is copied, asked at the press. */
  text(): string;
  /** A line with `role="status"`: the words are there for as long as the button shows them. */
  readonly said: Element | null;
  readonly words: { readonly copied: string; readonly refused: string };
  /** As long as the button shows that it is done. */
  readonly holdMs: number;
  /** The browser refused: the moment to select the text, so that a visitor's own keys can copy it. */
  refused?(): void;
}

/**
 * The button does what the sign for copying shows. A second sheet slides out from behind it; once the text is in the
 * clipboard the sheet comes over the first, and says so. Where the browser refuses, the two stay apart, in the colour of
 * trouble, and stay inside the button's own place. It works for any of our buttons: a small one on a block of code, and one
 * with only an icon, where the tick and the sign for trouble stand alone (`done: ""`, `failed: ""`). Every copy in the library looks like this, so it is written once. The look comes with the tokens (copies.ts there).
 */
export function createCopies(
  { root, motion, signal }: Pick<PieceContext<object>, "root" | "motion" | "signal">,
  { button, shows, text, said, words, holdMs, refused }: CopiesSetup,
): { copy(): Promise<void> } {
  let busy = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isApart: (() => void) | undefined;

  const sheet = root.ownerDocument.createElement("span");
  sheet.className = "xpui-copies__sheet";
  sheet.setAttribute("aria-hidden", "true");
  button.prepend(sheet);

  const sheets = createSprings({ root, motion, signal }, { apart: 0 }, ({ apart }) => {
    if (apart > 0) button.style.setProperty("--xpui-copies-apart", String(apart));
    else button.style.removeProperty("--xpui-copies-apart");
    if (apart > 0.96) isApart?.();
  });

  let revision = 0;
  let last: string | undefined;
  let result: "copied" | "failed" | undefined;
  function back(): void {
    button.removeAttribute("data-xpui-refused");
    shows.reset();
    sheets.to({ apart: 0 }, landing);
  }

  const action = createCopyAction({
    holdMs,
    write: (value) => root.ownerDocument.defaultView!.navigator.clipboard.writeText(value),
    onChange({ status, text: value }) {
      if (status === "idle" || status === "pending") {
        if (said) said.textContent = "";
        return;
      }
      if (value !== text()) return reset();
      result = status;
      if (said) said.textContent = status === "failed" ? words.refused : words.copied;
      if (status === "failed") {
        button.setAttribute("data-xpui-refused", "");
        timer = setTimeout(reset, REFUSED_MS);
        refused?.();
      }
    },
  });
  function reset(): void {
    revision++;
    clearTimeout(timer);
    last = undefined;
    result = undefined;
    busy = false;
    action.reset();
    isApart?.();
    isApart = undefined;
    back();
  }
  async function copy(): Promise<void> {
    if (busy || signal.aborted) return;
    const mine = ++revision;
    busy = true;
    clearTimeout(timer);
    button.removeAttribute("data-xpui-refused");
    shows.reset();
    const corner = root.ownerDocument.defaultView?.getComputedStyle?.(button).borderTopLeftRadius;
    if (corner) button.style.setProperty("--xpui-copies-corner", corner);
    const apart = new Promise<void>((resolve) => (isApart = resolve));
    sheets.to({ apart: 1 }, springs.touch);
    if (sheets.now.apart === 1) isApart?.();
    last = text();
    await Promise.all([action.copy(last), apart]);
    if (mine !== revision || signal.aborted) return;
    isApart = undefined;
    busy = false;
    if (last !== text()) return reset();
    if (result === "failed") return shows.fail();
    shows.done();
    sheets.to({ apart: 0 }, landing);
  }

  const check = () => { if (last !== undefined && text() !== last) reset(); };
  root.addEventListener("input", check, { signal });
  const Observer = root.ownerDocument.defaultView?.MutationObserver;
  const changes = Observer && new Observer(check);
  changes?.observe(root, { subtree: true, attributes: true, attributeFilter: ["data-xpui-copies"], childList: true, characterData: true });
  button.addEventListener("click", () => void copy(), { signal });
  signal.addEventListener("abort", () => {
    changes?.disconnect();
    action.destroy();
    clearTimeout(timer);
    isApart?.();
    if (said) said.textContent = "";
    sheet.remove();
    button.removeAttribute("data-xpui-refused");
    for (const name of ["apart", "corner"]) button.style.removeProperty(`--xpui-copies-${name}`);
  });
  return { copy };
}
