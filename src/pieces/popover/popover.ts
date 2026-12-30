import type { Reason } from "../../behaviours/dismiss.ts";
import type { Align, Side } from "../../behaviours/floating.ts";
import { ownId, putBack } from "../../behaviours/attributes.ts";
import { createCopies } from "../../behaviours/copies.ts";
import { createOpener } from "../../behaviours/opener.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { defaults as buttonDefaults, mount as mountButton } from "../button/button.ts";
import { mountButtons } from "../button/inside.ts";

export const defaults = { side: "below", align: "start" };

/** Events dispatched on the root element. */
export const events = { toggle: "xpui-popover-toggle" } as const;

/** Why it closed: what a layer says, its own button, something inside it, or a script. */
export type Closed = Reason | "opener" | "inside" | "call";

/** The greatest height of the panel. Past it, what is inside scrolls. */
const HIGHEST = 480;
/** A press in here is the affair of whatever is open inside the panel, and not the panel's. */
const PANELS = ".xpui-popover__panel, [popover], dialog";

/** One panel, and the button that opens it. */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const opener = root.querySelector<HTMLElement>(".xpui-popover__opener")!;
  const panel = root.querySelector<HTMLElement>(".xpui-popover__panel")!;
  const title = root.querySelector<HTMLElement>(".xpui-popover__title");

  // also when the page has kept a link from leaving: it was followed as far as this panel goes. It hears the press first, so
  // that the focus is back before the control does its work, and what that opens stays
  panel.addEventListener("click", ({ target, ctrlKey, metaKey, shiftKey }) => {
    const control = (target as Element).closest("a[href], [data-xpui-close]");
    if (control?.closest(PANELS) === panel && !ctrlKey && !metaKey && !shiftKey) opens.close("inside");
  }, { signal, capture: true });

  // Enter that is held down would go on pressing whatever has the focus next
  root.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.repeat && !(event.target as Element).matches("textarea")) event.preventDefault();
  }, { signal });

  mountButtons(root, signal);
  const copy = panel.querySelector<HTMLElement>(".xpui-popover__copy");
  const value = panel.querySelector<HTMLInputElement>(".xpui-popover__value");
  if (copy && value) {
    value.addEventListener("focus", () => value.select(), { signal });
    createCopies({ root, motion, signal }, {
      button: copy,
      shows: mountButton(copy),
      text: () => value.value,
      said: panel.querySelector(".xpui-popover__said"),
      words: { copied: copy.querySelector(".xpui-button__done")?.textContent ?? "", refused: "Not copied. The link is selected, so you can copy it yourself." },
      holdMs: buttonDefaults.holdMs,
      refused: () => value.focus(), // it is selected now, so the visitor's own keys can copy it
    });
  }

  putBack(signal, [[panel, "aria-labelledby"], [title, "id"]]);
  if (title) panel.setAttribute("aria-labelledby", ownId(title));

  const opens = createOpener<Closed>({ root, opener, panel, motion, signal }, {
    floating: { side: options.side as Side, align: options.align as Align, height: HIGHEST },
    coming: springs.touch,
    going: springs.track,
    told: (open, reason) => void root.dispatchEvent(new CustomEvent(events.toggle, { bubbles: true, detail: { open, reason } })),
  });

  opener.addEventListener("click", ({ detail }) => {
    const byKey = detail === 0;
    // the keyboard goes to the first thing inside, and everyone else to the panel, so that nothing is lit unasked
    if (!opens.isOpen) opens.open(byKey ? {} : { into: panel, showsFocus: false });
    else if (byKey && !opens.isLayer) opens.enter(); // it stands open already
    else opens.close("opener");
  }, { signal });

  return {
    get isOpen() {
      return opens.isOpen;
    },
    /** As a press on its button does. One that stands open on the page unfolds in its place, and leaves the focus where it is. */
    open: (): void => opens.unfold(),
    close: (): void => opens.close("call"),
  };
});
