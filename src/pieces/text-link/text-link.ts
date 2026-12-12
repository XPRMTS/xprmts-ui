import { onTouch } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";

export const defaults = {};

const STATE = "data-xpui-state";

/** The stylesheet draws everything. This only says when it is pressed: Enter presses nothing in a browser, and a short tap would not be seen. */
export const mount = createMount(defaults, ({ root, signal }) => {
  // a link in a sentence may be mounted by the sentence around it
  const link = root.querySelector<HTMLElement>(".xpui-text-link__words")?.parentElement ?? root;
  let isHeld = false;
  let isNear = false;

  function show(): void {
    if (!signal.aborted) link.setAttribute(STATE, isHeld ? "held" : isNear ? "near" : "rest");
  }
  const hold = (on: boolean): void => {
    isHeld = on;
    show();
  };
  const point = (on: boolean): void => {
    isNear = on;
    show();
  };

  onTouch(link, signal, { press: () => hold(true), release: () => hold(false) }, ["Enter"]);
  show();
  signal.addEventListener("abort", () => link.removeAttribute(STATE));

  return {
    /** Shows it as under a pointer, or no longer. A real pointer needs nothing of this. */
    point: (on = true): void => point(on),
    /** The block rises, as under Enter. Nothing is followed. */
    press: (): void => hold(true),
    /** And sinks again. */
    release: (): void => hold(false),
    /** As at rest. */
    reset: (): void => {
      isNear = false;
      hold(false);
    },
  };
});
