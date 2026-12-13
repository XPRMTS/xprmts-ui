import { createCopies } from "../../behaviours/copies.ts";
import { createMount } from "../../core/runtime/index.ts";
import { mount as mountButton } from "../button/button.ts";

export const defaults = {
  /** Milliseconds that "Copied" stays. */
  holdMs: 1400,
};

/** Copies the text on show, or the one the button carries. It says how it went, also to a screen reader. */
export const mount = createMount(defaults, ({ root, options: { holdMs }, motion, signal }) => {
  const button = root.querySelector<HTMLElement>(".xpui-copy-button__button")!;
  const shown = root.querySelector<HTMLElement>(".xpui-copy-button__text");
  const shows = mountButton(button, { holdMs });
  signal.addEventListener("abort", shows.destroy);

  return createCopies({ root, motion, signal }, {
    button, shows, holdMs,
    text: () => shown?.textContent ?? button.getAttribute("data-xpui-copies") ?? "",
    said: root.querySelector(".xpui-copy-button__said"),
    words: { copied: "Copied", refused: shown ? "Not copied. The text is selected, so you can copy it yourself." : "Not copied. The browser did not allow it." },
    refused: () => void (shown && root.ownerDocument.defaultView?.getSelection()?.selectAllChildren(shown)),
  });
});
