import type { PieceContext } from "../core/runtime/index.ts";
import type { Spring } from "../core/spring.ts";
import { ownId, putBack } from "./attributes.ts";
import { createLayer, type LayerOptions, type Reason } from "./dismiss.ts";
import { createFloating, type Align, type FloatingOptions, type Side } from "./floating.ts";
import { createSprings } from "./springs.ts";

export interface OpenerParts extends Pick<PieceContext<object>, "root" | "motion" | "signal"> {
  /** The button. What stands in it is the piece's own, and may change at any time. */
  readonly opener: HTMLElement;
  /**
   * The block that the panel belongs to, if it is more than the button: a text field together with its "Clear". The panel
   * hangs from it and takes its width from it, and a press on it is not outside. What is said about the panel, and the focus
   * as it comes back, belong to `opener`, which is in it.
   */
  readonly anchor?: HTMLElement;
  /** Without `popover` in its markup it stands open from the start, in a place of its own on the page. */
  readonly panel: HTMLElement;
}

export interface OpenerOptions<Why extends string> {
  /** It stands one space off from its button, unless `gap` says more. */
  readonly floating: FloatingOptions & { readonly side: Side; readonly align: Align };
  readonly layer?: Omit<LayerOptions, "close">;
  readonly coming: Spring;
  readonly going: Spring;
  /**
   * It has a place: as it opens, and when it turns or shifts. `left` and `right` in px, as the stylesheet has them: how far it
   * reaches past its button.
   */
  placed?(side: Side, left: number, right: number): void;
  /** It starts to close, and the focus is back. */
  closing?(reason: Reason | Why): void;
  /** It is closed, and out of the top layer. */
  ended?(): void;
  /** To tell the page. */
  told(isOpen: boolean, reason?: Reason | Why): void;
}

export interface Opener<Why extends string> {
  readonly isOpen: boolean;
  /** It is in use: over the page, or entered by key where it stands. Then Escape and a press beside it close it. */
  readonly isLayer: boolean;
  /**
   * Over the page. `into` takes the focus, instead of the first control inside. `atOnce`: without the movement.
   * After a press of the mouse `showsFocus` is false: otherwise a button reached by key before would pass its ring on.
   */
  open(how?: { readonly into?: HTMLElement | undefined; readonly showsFocus?: boolean; readonly atOnce?: boolean }): void;
  /** One that stands unfolds in its own place, and the focus stays where it is. Any other one opens over the page. */
  unfold(): void;
  /** The keyboard goes into one that stands open. */
  enter(): void;
  close(reason: Reason | Why): void;
}

/**
 * For what fades as it comes and goes. Asked for less movement it still fades, at its own pace: the stylesheet leaves out the
 * way and the size, with `--xpui-motion`.
 */
export const fading = ({ root, motion, signal }: Pick<PieceContext<object>, "root" | "motion" | "signal">): Parameters<typeof createSprings>[0] => ({
  ...(!motion.reduced && { root }),
  motion: { reduced: false, onChange: () => {} },
  signal,
});

/** A spring takes as long again for its last hundredth, and by then there is nothing of the panel left to see. */
const GONE = 0.006;

/**
 * A panel and the button that it belongs to: opening, closing, and what is said about it. It comes over the page
 * (floating.ts) as a layer (dismiss.ts), or stands open in a place of its own: then it takes no focus and closes for nobody
 * who is busy elsewhere, until someone uses it. The room it stood in stays when it closes.
 *
 * On the root it writes `data-xpui-at`, the side on which the panel is, for as long as anything of it is there, and for the
 * stylesheet `--xpui-opener-open` from 0 to 1, and `--xpui-opener-left` and `-right`: how far the panel reaches past its button,
 * so that it can grow from there.
 *
 * It does not listen for a press on the button: call `open` and `close`, because a press into a field that is being typed in must
 * not close its list. Enter is the piece's own as well, also while an input method has it (`isComposing`, or `keyCode` 229).
 * Escape is done here.
 *
 * Call it last in `mount`: a panel that the browser has opened before the script came is open from here on.
 */
export function createOpener<Why extends string>(
  { root, opener, anchor = opener, panel, motion, signal }: OpenerParts,
  { floating: asked, layer: rules, coming, going, placed, closing, ended, told }: OpenerOptions<Why>,
): Opener<Why> {
  const placing = { gap: "--xpui-space-2", ...asked } as const;
  const stands = !panel.hasAttribute("popover");
  const page = root.ownerDocument;
  let isOpen = stands;
  let over: AbortController | undefined; // while it is over the page, and not in a place of its own
  let floating: ReturnType<typeof createFloating> | undefined;

  putBack(signal, [[root, "data-xpui-at"], [opener, "popovertarget", "aria-expanded", "aria-controls"], [panel, "popover", "id", "inert"]]);

  const movement = createSprings(fading({ root, motion, signal }), { open: isOpen ? 1 : 0 }, ({ open }) => {
    root.style.setProperty("--xpui-opener-open", String(open));
    if (isOpen || open > GONE) return;
    if (open > 0) return movement.set({ open: 0 });
    end();
  });

  function stand(side: Side, left: number, width: number): void {
    root.setAttribute("data-xpui-at", side);
    const right = width - left - anchor.offsetWidth;
    root.style.setProperty("--xpui-opener-left", `${left}px`);
    root.style.setProperty("--xpui-opener-right", `${right}px`);
    placed?.(side, left, right);
  }

  function move(open: boolean): void {
    isOpen = open;
    panel.toggleAttribute("inert", !open); // while it folds, Tab would go into it and be lost with it
    opener.setAttribute("aria-expanded", String(open));
    if (!over) stand(placing.side, anchor.offsetLeft - panel.offsetLeft, panel.offsetWidth);
    movement.to({ open: open ? 1 : 0 }, open ? coming : going);
  }

  function lift({ into, showsFocus = true, atOnce = false }: Parameters<Opener<Why>["open"]>[0] = {}): void {
    panel.removeAttribute("inert"); // it takes the focus
    opener.setAttribute("aria-expanded", "true"); // it stops sinking under the press, before it is measured
    if (!over) {
      over = new AbortController();
      if (stands) root.style.height = page.defaultView!.getComputedStyle(root).height; // the panel leaves, and its room stays
    }
    floating ??= createFloating({ opener: anchor, panel, signal: over.signal }, placing, ({ side, width, joint }) => stand(side, joint - anchor.offsetWidth / 2, width));
    floating.show();
    if (into && !panel.matches(":focus-within")) into.focus({ preventScroll: true, ...(!showsFocus && { focusVisible: false }) });
    layer.open();
    move(true);
    if (atOnce) movement.set({ open: 1 });
  }

  function end(): void {
    if (!root.hasAttribute("data-xpui-at")) return; // it has not been open since
    over?.abort();
    floating = over = undefined;
    root.removeAttribute("data-xpui-at");
    if (stands) {
      panel.removeAttribute("popover");
      root.style.removeProperty("height");
    }
    ended?.();
  }

  function close(reason: Reason | Why): void {
    if (!isOpen || signal.aborted) return;
    if (layer.isOpen) {
      layer.closed();
      // it may have come back to another control of the same block
      if (anchor !== opener && anchor.matches(":focus-within")) opener.focus({ preventScroll: true });
    } else if (panel.matches(":focus-within")) opener.focus();
    closing?.(reason);
    move(false);
    told(false, reason);
  }

  const layer = createLayer({ opener: anchor, panel, signal }, { ...rules, close });

  // while it stands in its own place, nobody else listens for this. 229 and `isComposing`: an input method has the key
  root.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !isOpen || layer.isOpen || event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    close("escape");
  }, { signal });

  opener.removeAttribute("popovertarget");
  opener.setAttribute("aria-controls", ownId(panel));
  movement.set({});
  signal.addEventListener("abort", () => {
    over?.abort();
    for (const name of ["--xpui-opener-open", "--xpui-opener-left", "--xpui-opener-right", "height"]) root.style.removeProperty(name);
  });

  // a visitor was faster than the script, and the browser has opened it. It stays open for who is still here with the focus
  if (panel.matches(":popover-open")) {
    const { activeElement } = page;
    if (activeElement === page.body || root.contains(activeElement)) lift({ into: panel, atOnce: true });
    else panel.hidePopover();
  }

  return {
    get isOpen() {
      return isOpen;
    },
    get isLayer() {
      return layer.isOpen;
    },
    open(how) {
      if (isOpen || signal.aborted) return;
      lift(how);
      told(true);
    },
    unfold() {
      if (isOpen || signal.aborted) return;
      if (stands && over) end();
      if (stands) move(true);
      else lift({ into: panel });
      told(true);
    },
    enter: () => layer.open(),
    close,
  };
}
