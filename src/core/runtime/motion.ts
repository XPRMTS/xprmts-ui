export interface Motion {
  /** True while the visitor, the page or an element around the piece asks for stillness. Read it when a movement starts. */
  readonly reduced: boolean;
  /** Runs each time that changes, while the piece is mounted. */
  onChange(listener: (reduced: boolean) => void): void;
}

export const MOTION_ATTRIBUTE = "data-xpui-motion";

/** The element, then the host of each shadow tree around it: `closest` and an observer both stop at a shadow root. */
function* outward(root: Element): Generator<Element> {
  for (let at: Element | undefined = root; at; ) {
    yield at;
    const top = at.getRootNode();
    at = top.nodeType === 11 ? (top as ShadowRoot).host : undefined;
  }
}

/**
 * Three things ask for stillness: the system setting, `still` on the html element (a page's own motion switch), and
 * `data-xpui-motion="reduced"` on the piece's root or anything around it. The token stylesheet answers to the same three.
 * `moving` on the html element is the visitor's own choice of motion: it wins over the system setting, as `still` wins over its absence.
 * The page is the piece's own, which is not the script's when a page mounts a piece inside an iframe. A piece cloned from a
 * <template> belongs to a document with no window until it is put on a page: the script's page stands in.
 */
export function watchMotion(root: HTMLElement, signal: AbortSignal): Motion {
  const home = root.ownerDocument.defaultView ? root.ownerDocument : document;
  const page = home.documentElement;
  const system = home.defaultView!.matchMedia("(prefers-reduced-motion: reduce)");
  const read = (): boolean =>
    (system.matches && !page.classList.contains("moving")) || page.classList.contains("still") || [...outward(root)].some((at) => at.closest(`[${MOTION_ATTRIBUTE}="reduced"]`));

  const listeners: ((reduced: boolean) => void)[] = [];
  let told = read();
  const update = (): void => {
    const reduced = read();
    if (reduced === told) return;
    told = reduced;
    for (const listener of listeners) listener(reduced);
  };

  system.addEventListener("change", update, { signal });
  // two observers: one that watched the whole page for classes would wake on every hover
  const still = new MutationObserver(update);
  still.observe(page, { attributeFilter: ["class"] });
  const asked = new MutationObserver(update);
  const anywhere = { attributeFilter: [MOTION_ATTRIBUTE], subtree: true };
  asked.observe(page, anywhere); // whatever the piece is in now, it may be put on the page later
  for (const at of outward(root)) asked.observe(at.getRootNode(), anywhere);
  signal.addEventListener("abort", () => {
    still.disconnect();
    asked.disconnect();
  });

  return {
    // read afresh: observers report a moment later, and a press can come in between
    get reduced() {
      return read();
    },
    onChange: (listener) => void listeners.push(listener),
  };
}
