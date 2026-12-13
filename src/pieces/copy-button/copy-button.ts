import { createMount } from "../../core/runtime/index.ts";
import { mount as mountButton } from "../button/button.ts";

export const defaults = {
  /** Milliseconds that "Copied" stays. */
  holdMs: 1400,
};

/** "Failed" stays long enough to be read, and then the button is itself again. */
const REFUSED_MS = 4000;

/** Copies the text on show, or the one the button carries. It says how it went, also to a screen reader. */
export const mount = createMount(defaults, ({ root, options, signal }) => {
  const button = root.querySelector<HTMLElement>(".xpui-copy-button__button")!;
  const shown = root.querySelector<HTMLElement>(".xpui-copy-button__text");
  const said = root.querySelector<HTMLElement>(".xpui-copy-button__said")!;
  const { done, fail, reset, destroy } = mountButton(button, { holdMs: options.holdMs });
  let timer: ReturnType<typeof setTimeout> | undefined;

  function say(words: string, ms: number, after?: () => void): void {
    clearTimeout(timer);
    said.textContent = words;
    timer = setTimeout(() => {
      said.textContent = "";
      after?.();
    }, ms);
  }

  async function copy(): Promise<void> {
    const text = shown?.textContent ?? button.getAttribute("data-xpui-copies") ?? "";
    try {
      await root.ownerDocument.defaultView!.navigator.clipboard.writeText(text);
      if (signal.aborted) return;
      done();
      say("Copied", options.holdMs);
    } catch {
      if (signal.aborted) return;
      fail();
      // the text is marked, so one key is enough to copy it by hand
      if (shown) root.ownerDocument.defaultView?.getSelection()?.selectAllChildren(shown);
      say(shown ? "Not copied. The text is selected, so you can copy it yourself." : "Not copied. The browser did not allow it.", REFUSED_MS, reset);
    }
  }

  button.addEventListener("click", () => void copy(), { signal });
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    said.textContent = "";
    destroy();
  });
  return { copy };
});
