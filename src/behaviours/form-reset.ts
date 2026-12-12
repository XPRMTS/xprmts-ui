/** Anything a form can put back: an input, a select, a text area. */
interface Field {
  readonly form: EventTarget | null;
}

/**
 * Tells a piece that a form has put its fields back, once they are back: the form says so before it changes them, and only
 * changes them if nobody stops it. `fields` is asked each time, so they may come and go. `tell` gets the ones of that form.
 */
export function onReset<Of extends Field>(root: HTMLElement, signal: AbortSignal, fields: () => readonly Of[], tell: (back: readonly Of[]) => void): void {
  const hear = (event: Event): void => {
    const { target } = event;
    setTimeout(() => {
      if (signal.aborted || event.defaultPrevented) return;
      const back = fields().filter(({ form }) => form === target);
      if (back.length > 0) tell(back);
    }, 0);
  };
  // it never leaves a shadow tree, and a piece that is not on the page yet has only its page to ask
  for (const tree of new Set<EventTarget>([root.ownerDocument, root.getRootNode()])) tree.addEventListener("reset", hear, { signal });
}

/**
 * Tells a piece that someone has come back to the page and the browser may have filled its fields in again, without an event
 * for any of them and sometimes after the script has run. A page that was only asleep is as it was left, and nothing is told.
 */
export function onReturn(root: HTMLElement, signal: AbortSignal, tell: () => void): void {
  root.ownerDocument.defaultView?.addEventListener("pageshow", ({ persisted }) => void (persisted || tell()), { signal });
}
