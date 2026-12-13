import { everyFrame, type PieceContext } from "../core/runtime/index.ts";

export type Side = "below" | "above" | "start" | "end";
export type Align = "start" | "center" | "end";

export interface FloatingOptions {
  /** Where it stands. It turns to the other side only when it does not fit here and has more room there. */
  readonly side?: Side;
  /** Which edges line up. Where that would leave the window, the other two do, and it only shifts where neither fits. */
  readonly align?: Align;
  /** In px, or the name of a token with a length in it. */
  readonly gap?: number | `--xpui-${string}`;
  /** "opener": exactly as wide. "least-opener": at least as wide. */
  readonly width?: "own" | "opener" | "least-opener";
  /** The greatest height. With less room it is lower, and its `[data-xpui-scroll]` part scrolls, or else the panel. */
  readonly height?: number;
  /** What stays free at the edge of the visible window. */
  readonly margin?: number;
}

/** Where the panel stands now, for whoever draws it. */
export interface Place {
  readonly side: Side;
  readonly align: Align;
  readonly width: number;
  readonly height: number;
  /** Where the opener's middle is along the panel's edge, from the left or from the top. */
  readonly joint: number;
}

export interface Floating {
  /** Into the top layer, and placed before it is first painted. Returns the `hide` of this one opening: see there. */
  show(): () => void;
  /**
   * Out of the top layer, at once. At the end of a closing movement call what `show` returned instead: it does nothing once
   * the panel has been shown again, so a movement that ends late cannot take away a panel that has just opened.
   */
  hide(): void;
  /** After its contents changed. What the window does to it, it notices itself. */
  update(): void;
}

/**
 * Sent to the panel when its opener has left the page or is scrolled out of sight. A layer hears it and asks to be closed.
 * What is no layer, such as a tooltip, listens for it itself.
 */
export const ADRIFT = "xpui-adrift";

/** A node and everything around it, as it is drawn: through slots, and out of shadow trees. */
export function upward(from: Node | null | undefined): Node[] {
  const path: Node[] = [];
  for (let at = from; at; at = (at as Element).assignedSlot ?? at.parentNode ?? (at as ShadowRoot).host) path.push(at);
  return path;
}

type Edges = Readonly<Record<"left" | "top" | "right" | "bottom", number>>;

/**
 * A rectangle on the screen, in the pixels of an element that is zoomed. A `zoom` around the panel reaches it in the top layer
 * as well, and its `left` and its width are then larger on the screen than they say. A `scale` around it does not reach it.
 */
export const inOwnPixels = ({ left, top, right, bottom }: Edges, zoom: number): Edges => ({ left: left / zoom, top: top / zoom, right: right / zoom, bottom: bottom / zoom });

/** How much an element is zoomed by everything around it and by itself. Safari does not say it in one number. */
const zoomOf = (at: Element, view: Window): number =>
  at.currentCSSZoom ?? upward(at).reduce((zoom, one) => zoom * (one.nodeType === 1 ? parseFloat(view.getComputedStyle(one as Element).getPropertyValue("zoom")) || 1 : 1), 1);

/** The part of the window that is seen, less what stays free, in the pixels of an element with that zoom. */
export function roomIn({ offsetLeft, offsetTop, width, height }: Pick<VisualViewport, "offsetLeft" | "offsetTop" | "width" | "height">, margin: number, zoom: number): Edges {
  const { left, top, right, bottom } = inOwnPixels({ left: offsetLeft, top: offsetTop, right: offsetLeft + width, bottom: offsetTop + height }, zoom);
  return { left: left + margin, top: top + margin, right: right - margin, bottom: bottom - margin };
}

/** A panel is never squeezed lower than this, two rows to press. It covers its opener instead. */
const LEAST = 96;

const OPPOSITE = { below: "above", above: "below", start: "end", end: "start" } as const;

/** Inside both limits. Where they leave no room, the lower one counts. */
const within = (value: number, least: number, most: number): number => Math.max(least, Math.min(value, most));

/**
 * Where a panel of this size stands, all in the panel's own px. `room` is the part of the window it may use, and `most` comes
 * back as the greatest height it may have there.
 */
export function stand(
  opener: Edges,
  panel: { readonly width: number; readonly height: number },
  room: Edges,
  { side, align, gap, most, rtl }: { readonly side: Side; readonly align: Align; readonly gap: number; readonly most: number; readonly rtl: boolean },
): Place & { readonly left: number; readonly top: number; readonly most: number } {
  const upright = side === "below" || side === "above";
  // one calculation for both directions: `near` and `far` are top and bottom, or left and right
  const [near, far, start, end] = upright ? (["top", "bottom", "left", "right"] as const) : (["left", "right", "top", "bottom"] as const);

  const isBefore = upright ? side === "above" : (side === "start") !== rtl;
  const before = opener[near] - gap - room[near];
  const after = room[far] - opener[far] - gap;
  const [here, there] = isBefore ? [before, after] : [after, before];
  const needed = upright ? Math.min(panel.height, most) : panel.width;
  const turns = needed > here && there > here;

  const tallest = Math.max(0, Math.min(most, room.bottom - room.top, upright ? Math.max(turns ? there : here, Math.min(needed, LEAST)) : Infinity));
  const height = Math.min(panel.height, tallest);
  const [depth, length] = upright ? [height, panel.width] : [panel.width, height];

  const middle = (opener[start] + opener[end]) / 2;
  const from = (edge: Align): number => (edge === "center" ? middle - length / 2 : (edge === "start") !== (upright && rtl) ? opener[start] : opener[end] - length);
  const lined = ([align, "start", "end"] as const).find((edge) => from(edge) >= room[start] && from(edge) + length <= room[end]) ?? align;
  const along = within(from(lined), room[start], room[end] - length);
  const across = within(isBefore !== turns ? opener[near] - gap - depth : opener[far] + gap, room[near], room[far] - depth);

  return {
    side: turns ? OPPOSITE[side] : side,
    align: lined,
    width: panel.width,
    height,
    joint: within(middle - along, 0, length),
    left: upright ? along : across,
    top: upright ? across : along,
    most: tallest,
  };
}

const px = (value: number): string => `${value}px`;

/**
 * Keeps a panel at its opener, over everything else on the page. The panel stays where it is in the document, so it goes on
 * following the corners, the colours and the speed around it. It is measured without its transforms: move, scale and
 * fade it as you like. `left`, `top` and `width` are set here, and the greatest height of the part that scrolls.
 */
export function createFloating(
  { opener, panel, signal }: Pick<PieceContext<object>, "signal"> & { readonly opener: HTMLElement; readonly panel: HTMLElement },
  { side = "below", align = "start", gap = "--xpui-gap-cut", width = "own", height = 320, margin = 8 }: FloatingOptions = {},
  draw: (place: Place) => void = () => {},
): Floating {
  const { style } = panel;
  let life: AbortController | undefined; // from show to hide
  let opening = 0;
  let drawn = "";
  let waiting = false;
  let stale = false; // its own width has to be measured again

  // not the list of a select that is in this panel
  const scroller = (): HTMLElement =>
    [...panel.querySelectorAll<HTMLElement>("[data-xpui-scroll]")].find((at) => at.closest("[popover], dialog") === panel) ?? panel;

  function place(): void {
    // what is not drawn has no size to count with. An opener that is gone leaves the panel where it was while it closes
    if (!life || [opener, panel].some((at) => at.getClientRects().length === 0)) return;
    const view = panel.ownerDocument.defaultView!;
    const zoom = zoomOf(panel, view);
    const room = roomIn(view.visualViewport!, margin, zoom);
    const from = inOwnPixels(opener.getBoundingClientRect(), zoom);
    const css = view.getComputedStyle(panel);
    const list = scroller();

    if (stale) {
      stale = false;
      const { scrollTop } = list;
      const widest = room.right - room.left;
      const asOpener = px(Math.min(from.right - from.left, widest));
      // measured at the left edge, because a fixed box has only the room to the right of it
      Object.assign(style, { inset: "0 auto auto 0", margin: "0", boxSizing: "border-box", width: width === "opener" ? asOpener : "" });
      if (width === "least-opener") style.minWidth = asOpener;
      // a little more than was read: the browser rounds down, and the last word would wrap
      if (width !== "opener") style.width = px(Math.min(parseFloat(css.width) + 0.02, widest));
      // on a real property a token can be any length, a calc() too
      style.scrollMarginTop = typeof gap === "number" ? px(gap) : `var(${gap})`;
      list.style.boxSizing = "border-box";
      list.scrollTop = scrollTop;
    }

    const now = parseFloat(css.height);
    const { left, top, most, ...found } = stand(
      from,
      { width: parseFloat(css.width), height: now + list.scrollHeight - list.clientHeight },
      room,
      { side, align, gap: parseFloat(css.scrollMarginTop), most: height, rtl: css.direction === "rtl" },
    );
    list.style.maxHeight = px(Math.max(0, list === panel ? most : most - now + list.offsetHeight));
    style.left = px(left);
    style.top = px(top);

    const key = Object.values(found).join();
    if (key === drawn) return;
    drawn = key;
    draw(found);
  }

  /** Once in the next frame, however many things ask for it. */
  function soon(): void {
    if (waiting) return;
    waiting = true;
    everyFrame(() => {
      waiting = false;
      place();
      return false;
    }, life!.signal);
  }
  const afresh = (): void => {
    stale = true;
    soon();
  };

  function watch(): void {
    const on = (life = new AbortController()).signal;
    const view = panel.ownerDocument.defaultView!;
    const sizes = new view.ResizeObserver(afresh);
    sizes.observe(panel);
    // everything around the opener: whatever grows beside it or scrolls takes it along
    for (const at of upward(opener)) {
      at.addEventListener("scroll", soon, { signal: on, passive: true });
      if (at.nodeType === 1) sizes.observe(at as Element);
    }
    for (const what of [view, view.visualViewport!]) what.addEventListener("resize", afresh, { signal: on });
    view.visualViewport!.addEventListener("scroll", soon, { signal: on });

    let seen = false;
    const sight = new view.IntersectionObserver((entries) => {
      const { isIntersecting } = entries.at(-1)!;
      if (!isIntersecting && (seen || !opener.isConnected)) panel.dispatchEvent(new Event(ADRIFT));
      seen ||= isIntersecting;
    });
    sight.observe(opener);
    on.addEventListener("abort", () => {
      sizes.disconnect();
      sight.disconnect();
    });
  }

  function hide(): void {
    life?.abort();
    life = undefined;
    waiting = false;
    if (panel.matches(":popover-open")) panel.hidePopover();
  }

  function update(): void {
    stale = true;
    place();
  }

  panel.popover = "manual";
  signal.addEventListener("abort", () => {
    hide();
    for (const { style } of [panel, scroller()]) {
      for (const name of ["inset", "margin", "box-sizing", "width", "min-width", "max-height", "scroll-margin-top"]) style.removeProperty(name);
    }
  });

  return {
    show() {
      if (signal.aborted) return hide;
      const mine = ++opening;
      if (!panel.matches(":popover-open")) {
        hide();
        panel.showPopover();
      }
      if (!life) watch(); // also when it was open before this piece was mounted
      drawn = "";
      update();
      return () => {
        if (mine === opening) hide();
      };
    },
    hide,
    update,
  };
}
