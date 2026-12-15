import { createSprings } from "../../behaviours/springs.ts";
import { FINGER_MS, SEEN_MS } from "../../behaviours/touch.ts";
import { createMount, isByKey } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { inkOf, lie, read, type Color, type Rgb } from "./ink.ts";

/** What can be framed: a link, a button that can be pressed, a field, and whatever the page marks. */
const TARGETS =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"]), [role="tab"], [role="menuitem"], [role="option"], [role="radio"], [data-xpui-viewfinder-target]';

export const defaults = { fit: "auto", targets: TARGETS };

/** What the page may choose, and the marks stand on while nothing is pointed at or focused. */
const HOME = '[aria-current]:not([aria-current="false"]), [aria-selected="true"], [aria-pressed="true"], [aria-checked="true"], [data-xpui-viewfinder-home]';
const HOME_ATTRIBUTES = ["aria-current", "aria-selected", "aria-pressed", "aria-checked", "data-xpui-viewfinder-home"];

/** The ring's offset and width (3 and 2), then 5px of air: the marks never read as the ring drawn twice. */
const EDGE = 10;
/** Round bare words: to the sides and above and below. Never past the subject's own box, where the ring stands 3px outside. */
const WORDS = { x: 9, y: 6 };
/** The straight part of a mark beyond its curve, at most. */
const ARM = 12;
/** How far the marks stand off as they appear, as they go, and at the most while they travel. In px, and px per px/s. */
const OFF = { appear: 12, go: 10, travel: 8, perSpeed: 0.012 };
/** The name the marks' colour has in the stylesheet: it is what the layer is given, and with none they stand in the page's own ink. */
const INK = "--xpui-viewfinder-frame-ink";
/** What changes the look of the page, and with it the colors the marks are judged on. */
const LOOK_ATTRIBUTES = ["data-xpui-look", "data-xpui-ground"];
/** The colors of the ring: the accent, and the focus color that stands for it. Marks in either would be the ring drawn twice. */
const RING_COLORS = ["--xpui-accent", "--xpui-focus"];
/** The longest an arm may be, as a share of the shorter side of what is framed: the marks of two sides stay apart. */
const MOST_OF_A_SIDE = 0.4;
/** A frame that took longer than this has no speed worth reading: the tab was away. */
const LONGEST_FRAME_MS = 100;
/** Not a press of anything: a key held down for another. */
const MODIFIER = /^(?:Shift|Control|Alt|AltGraph|Meta|CapsLock|Unidentified)$/;

interface Place {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}
const PLACE: readonly (keyof Place)[] = ["x", "y", "w", "h", "r"];
/** How far an edge may differ and still be the same one. */
const SAME = 0.25;
/** How many pixels one unit of each stands for, so that a travel ends when less than half a pixel is left. */
const PIXELS = { x: 1, y: 1, w: 1, h: 1, r: 1, spread: 1, show: 40 };

/** Nothing in it: a fill that is clear, also as a browser in forced colors writes it, `rgba(255, 255, 255, 0)`. Read the alpha, not the colour. */
const isClear = (color: string): boolean => color === "transparent" || /(?:,|\/)\s*0(?:%|\s*)\)$/.test(color);

export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const page = root.ownerDocument;
  const view = page.defaultView!;
  const fit = options.fit === "words" || options.fit === "edge" ? options.fit : "auto";
  // a selector that does not parse would throw on every pointer move
  const targets = ((): string => {
    try {
      root.matches(options.targets);
      return options.targets;
    } catch {
      return TARGETS;
    }
  })();

  const layer = page.createElement("span");
  layer.className = "xpui-viewfinder-frame__layer";
  layer.setAttribute("aria-hidden", "true");
  const marks = ["tl", "tr", "bl", "br"].map((at) => {
    const mark = page.createElement("span");
    mark.className = "xpui-viewfinder-frame__mark";
    mark.setAttribute("data-xpui-at", at); // the stylesheet gives each its two sides, and their weight
    layer.append(mark);
    return mark;
  });
  root.append(layer);
  signal.addEventListener("abort", () => layer.remove());

  // what has the marks, by who asked: the newest of the pointer and the keyboard wins
  const by: { touch: HTMLElement | null; key: HTMLElement | null; pointer: HTMLElement | null; script: HTMLElement | null; keyAt: number; pointerAt: number } = {
    touch: null, key: null, pointer: null, script: null, keyAt: 0, pointerAt: 0,
  };
  let order = 0;
  let over: HTMLElement | null = null; // the subject the pointer is in right now: moving inside it asks for nothing

  let subject: HTMLElement | null = null;
  let shown = false; // the marks stand on something, or are on their way to
  let aim: Place | undefined; // where they are going
  let ringed = false; // the subject had its ring when it was measured: edges stand further out then

  let onWords = false; // the marks lie on the subject's own ground, inside its box, and not outside it
  let inked: string | undefined; // what the layer was given for ink
  let inkStale = false; // the subject changed, and its colour is read again where the marks land: it may have been on its way to another
  // what the layer covers: the region's padding box, or all of its scroll area where it scrolls itself. Marks are put in its pixels
  const room = { x: 0, w: 0, h: 0 };

  const box = createSprings({ root, motion, signal }, { x: 0, y: 0, w: 0, h: 0, r: 0, spread: 0, show: 0 }, draw);

  // springs.ts tells no speed, and the stand-off is the speed: it is read from the last two frames
  let last: { at: number; x: number; y: number; w: number; h: number } | undefined;
  let drawnArm = -1;
  let drawnCorner = -1;
  // how far out the marks may stand, on each axis, while they stand wide at a subject that shows its ring: never into the ring
  let slack = { x: Infinity, y: Infinity }; // what measure() found for the subject it measured last
  let cap = { x: Infinity, y: Infinity }; // what the standing wide is held to now

  const usable = (element: HTMLElement | null): element is HTMLElement => element !== null && element.isConnected && root.contains(element) && element.getClientRects().length > 0;

  /** Makes the layer cover what the region shows, and all of what it scrolls where it scrolls itself. */
  function fitLayer(): void {
    const style = view.getComputedStyle(root);
    const scrolls = (overflow: string | undefined): boolean => overflow === "auto" || overflow === "scroll" || overflow === "hidden";
    const w = scrolls(style.overflowX) ? Math.max(root.scrollWidth, root.clientWidth) : root.clientWidth;
    const h = scrolls(style.overflowY) ? Math.max(root.scrollHeight, root.clientHeight) : root.clientHeight;
    // writing from right to left, the scroll area reaches to the left of where the padding box begins
    const x = scrolls(style.overflowX) && style.direction === "rtl" ? root.clientWidth - w : 0;
    if (x !== room.x) layer.style.left = `${(room.x = x)}px`;
    if (w !== room.w) layer.style.width = `${(room.w = w)}px`;
    if (h !== room.h) layer.style.height = `${(room.h = h)}px`;
  }
  fitLayer();

  /** The place and shape of the marks round one subject, in the layer's own pixels. */
  function measure(element: HTMLElement, rings: boolean): Place {
    fitLayer();
    const area = root.getBoundingClientRect();
    const scale = area.width / root.offsetWidth || 1; // a page may scale what is around the piece
    const style = view.getComputedStyle(element);
    const edge = element.getBoundingClientRect();
    const hasEdge = [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth].some((width) => parseFloat(width) > 0);
    const bare = (onWords = fit === "auto" ? !hasEdge && isClear(style.backgroundColor) && (style.backgroundImage || "none") === "none" : fit === "words");
    let left: number, top: number, right: number, bottom: number, corner: number;

    if (bare) {
      // the words: inside the hit area, and so inside where the ring stands
      const range = page.createRange();
      range.selectNodeContents(element);
      const words = range.getBoundingClientRect();
      const text = words.width > 0 && words.height > 0 ? words : edge;
      left = Math.max(edge.left, text.left - WORDS.x * scale);
      top = Math.max(edge.top, text.top - WORDS.y * scale);
      right = Math.min(edge.right, text.right + WORDS.x * scale);
      bottom = Math.min(edge.bottom, text.bottom + WORDS.y * scale);
      corner = parseFloat(view.getComputedStyle(root).getPropertyValue("--xpui-radius-cut")) || 2;
      // the ring stands from its offset outward, so a mark may reach out to the box, or as far in as an inset ring begins
      const reach = Math.max(0, -(parseFloat(style.outlineOffset) || 0));
      slack = {
        x: Math.max(0, Math.min(left - edge.left, edge.right - right) / scale - reach),
        y: Math.max(0, Math.min(top - edge.top, edge.bottom - bottom) / scale - reach),
      };
    } else {
      slack = { x: Infinity, y: Infinity }; // outside the box already, and 5px outside the ring as well: wide goes further out
      // a thing with an edge: outside its ring. One that is further out pushes them with it
      let off = EDGE;
      if (rings) off = Math.max(off, parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth) + 5 || 0);
      left = edge.left - off * scale;
      top = edge.top - off * scale;
      right = edge.right + off * scale;
      bottom = edge.bottom + off * scale;
      const radius = style.borderTopLeftRadius;
      const own = (parseFloat(radius) || 0) * (radius.includes("%") ? Math.min(edge.width, edge.height) / 100 : 1);
      corner = Math.min(own, Math.min(edge.width, edge.height) / 2) + off; // one centre with the subject's corner and with its ring
    }
    // a region that scrolls itself carries its layer: what is seen now, plus what is scrolled away
    const x = (left - area.left) / scale - root.clientLeft + (root.scrollLeft || 0) - room.x;
    const y = (top - area.top) / scale - root.clientTop + (root.scrollTop || 0);
    return { x, y, w: (right - left) / scale, h: (bottom - top) / scale, r: corner };
  }

  const isAt = (now: Readonly<Place>, there: Readonly<Place>): boolean => PLACE.every((name) => now[name] === there[name]);
  const isNear = (a: Readonly<Place>, b: Readonly<Place>): boolean => PLACE.every((name) => Math.abs(a[name] - b[name]) < SAME);

  function draw(now: Readonly<Record<keyof typeof PIXELS, number>>): void {
    const { w: width, h: height } = room;
    // the stand-off follows the speed of the box: nothing at the start, most a third of the way, nothing as it lands
    let off = now.spread;
    const at = performance.now();
    if (aim && !isAt(now, aim)) {
      if (last && at > last.at && at - last.at < LONGEST_FRAME_MS) {
        const moved = Math.hypot(now.x - last.x, now.y - last.y) + 0.5 * (Math.abs(now.w - last.w) + Math.abs(now.h - last.h));
        off += Math.min(OFF.travel, ((moved * 1000) / (at - last.at)) * OFF.perSpeed);
      }
      last = { at, x: now.x, y: now.y, w: now.w, h: now.h };
    } else last = undefined;

    // nothing outside the piece, in any frame: they stand off only as far as there is room on both sides of an axis, so they stay even
    const spreadX = Math.max(0, Math.min(off, cap.x, now.x, width - now.x - now.w));
    const spreadY = Math.max(0, Math.min(off, cap.y, now.y, height - now.y - now.h));
    const x0 = Math.max(0, now.x - spreadX);
    const y0 = Math.max(0, now.y - spreadY);
    const x1 = Math.min(width, now.x + now.w + spreadX);
    const y1 = Math.min(height, now.y + now.h + spreadY);
    const radius = Math.max(0, now.r); // they keep their shape while they stand off
    const short = Math.min(x1 - x0, y1 - y0);
    // at most two fifths of the shorter side, so the marks of two sides never touch on a small subject
    const arm = Math.min(MOST_OF_A_SIDE * short, Math.max(4, Math.min(radius + ARM, Math.max(8, 0.3 * short))));
    const corner = Math.min(radius, 0.55 * arm);
    // written when it changes by more than a twentieth of a pixel, and the marks stand by what is written: their outer corner is exact
    if (Math.abs(arm - drawnArm) > 0.05) {
      drawnArm = arm;
      for (const mark of marks) mark.style.width = mark.style.height = `${arm.toFixed(2)}px`;
    }
    const long = Number(drawnArm.toFixed(2));
    if (Math.abs(corner - drawnCorner) > 0.05) {
      drawnCorner = corner;
      const [tl, tr, bl, br] = marks as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
      tl.style.borderTopLeftRadius = tr.style.borderTopRightRadius = bl.style.borderBottomLeftRadius = br.style.borderBottomRightRadius = `${corner.toFixed(2)}px`;
    }
    const corners = [[x0, y0], [x1 - long, y0], [x0, y1 - long], [x1 - long, y1 - long]] as const;
    marks.forEach((mark, i) => (mark.style.transform = `translate(${corners[i]![0].toFixed(2)}px, ${corners[i]![1].toFixed(2)}px)`));
    layer.style.opacity = Math.max(0, Math.min(1, now.show)).toFixed(3);
    if (inkStale && aim && isAt(now, aim)) {
      inkStale = false;
      if (subject) ink(subject);
    }
  }

  /** Puts the marks somewhere without a movement. */
  function put(values: Partial<Record<keyof typeof PIXELS, number>>): void {
    last = undefined;
    box.set(values);
  }

  /**
   * The ground the marks lie on: what is behind the subject, down to the first fill that is solid, else the page's canvas, which is
   * taken to be as far from the ink of the page's text as it goes. Outside the subject's box they lie on its parent's ground.
   */
  function groundOf(element: HTMLElement, body: Color | undefined): Rgb | undefined {
    const layers: Color[] = [];
    let solid = false;
    for (let at: Element | null = onWords ? element : element.parentElement; at && !solid; at = at.parentElement) {
      const text = colorOf(at, "background-color");
      const fill = read(text);
      // a fill in a form that is not read (lab, oklch) is not clear: the ground is not known, and the page's own ink is safe on it
      if (!fill && text && !isClear(text)) return undefined;
      if (!fill || fill.alpha === 0) continue;
      layers.push(fill);
      solid = fill.alpha >= 0.99;
    }
    const lit = body ? body.rgb.reduce((sum, channel) => sum + channel, 0) > 3 * 128 : false;
    return layers.reduceRight((under, fill) => lie(fill, under), (lit ? [0, 0, 0] : [255, 255, 255]) as Rgb);
  }

  /**
   * What the browser makes of a color: it is given to the layer as its outline color, which no mark inherits, and read back. Never
   * as its `color`: the marks stand in `currentColor` when nothing is written, and any browser that works the layer's style out
   * for the read would start them on their way to that color, and back (WebKit paints one frame of it).
   */
  function worked(color: string): string {
    layer.style.outlineColor = color;
    const is = view.getComputedStyle(layer).outlineColor;
    layer.style.outlineColor = "";
    return is || color;
  }

  /** The color is the ring's: the accent, or the focus color that stands for it. */
  const isRing = (color: string): boolean => RING_COLORS.some((name) => worked(`var(${name})`) === color);

  /** The end of a running transition of `property` on the element, as the browser writes it, or nothing. */
  function endOf(element: Element, property: "color" | "background-color"): string | undefined {
    for (const run of element.getAnimations?.() ?? []) {
      if ((run as Partial<CSSTransition>).transitionProperty !== property) continue;
      const end = (run.effect as KeyframeEffect | null)?.getKeyframes().at(-1)?.[property === "color" ? "color" : "backgroundColor"];
      if (typeof end === "string" && end !== "") return worked(end);
    }
    return undefined;
  }

  /**
   * A color of the element as it will stand: the one a running transition of it is on its way to, else the one it has. A link that is
   * entered starts a transition from bone-2 to bone in the same frame, and the marks would follow the start. Words that take their
   * color from a parent that is in the middle of its own transition have the end of that one.
   */
  function colorOf(element: Element, property: "color" | "background-color" = "color"): string {
    const now = view.getComputedStyle(element)[property === "color" ? "color" : "backgroundColor"];
    const own = endOf(element, property);
    if (own !== undefined || property !== "color") return own ?? now;
    for (let up = element.parentElement; up; up = up.parentElement) {
      if (view.getComputedStyle(up).color !== now) break; // it has a color of its own: not the parent's
      const end = endOf(up, "color");
      if (end !== undefined) return end;
    }
    return now;
  }

  /** The marks take the colour of the words they frame, when that shows against the ground, else the page's own ink. */
  function ink(element: HTMLElement): void {
    const own = colorOf(element);
    const body = view.getComputedStyle(root).color;
    const ground = own === body ? undefined : groundOf(element, read(body));
    const next = ground && !isRing(own) ? inkOf(own, ground) : undefined;
    if (next === inked) return;
    inked = next;
    if (next) layer.style.setProperty(INK, next);
    else layer.style.removeProperty(INK);
  }

  const sizes = view.ResizeObserver ? new view.ResizeObserver(() => (usable(subject) ? go(subject, true) : pick())) : undefined;
  function watch(next: HTMLElement | null): void {
    sizes?.disconnect();
    for (const one of [root, next]) if (one) sizes?.observe(one);
  }
  signal.addEventListener("abort", () => sizes?.disconnect());

  /**
   * Sends the marks to a subject, or away. The same subject again changes nothing, unless its ring came or went (the marks
   * stand further out from an edge then), or it moved by itself: then they stay on it, with no movement of their own.
   */
  function go(next: HTMLElement | null, layout = false): void {
    const same = next === subject;
    const rings = next !== null && next === by.key;
    if (same && !layout && rings === ringed) return;
    if (!same) watch(next);
    subject = next;
    const quiet = motion.reduced;
    if (!next) {
      aim = undefined;
      cap = { x: Infinity, y: Infinity };
      if (!shown) return;
      shown = false;
      if (quiet) put({ show: 0, spread: 0 });
      else box.to({ show: 0, spread: OFF.go }, springs.touch, PIXELS);
      return;
    }
    const place = measure(next, rings);
    ringed = rings;
    if (!same) {
      ink(next);
      inkStale = true;
    }
    if (same && aim && isNear(place, aim)) return;
    const stands = aim && isAt(box.now, aim); // the marks are not on their way
    // a move by key: the new subject shows its ring at once, and marks flying in would cross it
    const byKey = !same && rings && shown && !quiet;
    if (!same) cap = rings ? slack : { x: Infinity, y: Infinity }; // standing wide never reaches a ring that shows
    aim = place;
    if (layout && same) {
      if (stands || quiet) put(place);
      else box.to(place, springs.turn, PIXELS);
      return;
    }
    if (quiet) {
      put({ ...place, show: 1, spread: 0 });
    } else if (!shown || byKey || box.now.show < 0.02) {
      // from nothing, or by key (they leave the old subject at once, and do not travel): they start wide, and close in as they turn solid
      put({ ...place, spread: OFF.appear, show: 0 });
      box.to({ spread: 0, show: 1 }, springs.turn, PIXELS);
    } else {
      // from one subject to the next, from where they are, at the speed they have
      box.to({ ...place, spread: 0, show: 1 }, springs.turn, PIXELS);
    }
    shown = true;
  }

  /** The one the page has chosen. */
  const chosen = (): HTMLElement | null => [...root.querySelectorAll<HTMLElement>(HOME)].find(usable) ?? null;

  /** Who has the marks now: a finger, then the newest of the keyboard and the pointer, then a script, then the chosen one. */
  function pick(): void {
    const key = usable(by.key) ? by.key : null;
    const pointer = usable(by.pointer) ? by.pointer : null;
    const next =
      (usable(by.touch) ? by.touch : null) ??
      (key && pointer ? (by.keyAt > by.pointerAt ? key : pointer) : (key ?? pointer)) ??
      (usable(by.script) ? by.script : null) ??
      chosen();
    go(next);
  }

  /** The subject an event is in: what the page can point at, inside this region and not the marks. */
  const subjectOf = (event: Event): HTMLElement | null => {
    const at = event.target as Element | null;
    const one = at?.closest?.(targets) as HTMLElement | null | undefined;
    return one && one !== root && root.contains(one) && !layer.contains(one) ? one : null;
  };

  // the pointer: what it enters. A mouse that only moves inside the subject it is on takes nothing, and leaving to the gap between two keeps the last
  root.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch") return;
    const next = subjectOf(event);
    if (next === over) return;
    over = next;
    if (!next) return;
    by.pointer = next;
    by.pointerAt = ++order;
    pick();
  }, { signal });
  root.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "touch") return;
    over = by.pointer = null;
    pick();
  }, { signal });

  // a finger: where it presses, the marks go, and stay at least as long as a tap is seen to land. A scroll is no press
  let finger: { id: number; element: HTMLElement; at: number } | undefined;
  let landing: ReturnType<typeof setTimeout> | undefined; // it has gone down, and is not a press yet
  let leaving: ReturnType<typeof setTimeout> | undefined; // it has lifted, and the tap is still being seen
  const lands = (): void => {
    clearTimeout(landing);
    if (!finger) return;
    by.touch = finger.element;
    pick();
  };
  const lifts = (): void => {
    const { element, at } = finger!;
    finger = undefined;
    clearTimeout(leaving);
    leaving = setTimeout(() => {
      if (by.touch === element) by.touch = null;
      pick();
    }, Math.max(0, SEEN_MS - (performance.now() - at)));
  };
  const cancels = (): void => {
    clearTimeout(landing);
    if (finger && by.touch === finger.element) by.touch = null;
    finger = undefined;
    pick();
  };
  root.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch") {
      // a press by hand takes the ring away, and the keyboard's claim with it
      by.key = null;
      pick();
      return;
    }
    const element = subjectOf(event);
    if (!element || !event.isPrimary) return;
    clearTimeout(landing);
    finger = { id: event.pointerId, element, at: performance.now() };
    landing = setTimeout(lands, FINGER_MS);
  }, { signal });
  root.addEventListener("pointerup", (event) => {
    if (!finger || event.pointerId !== finger.id) return;
    lands();
    lifts();
  }, { signal });
  root.addEventListener("pointercancel", (event) => {
    if (finger && event.pointerId === finger.id) cancels();
  }, { signal });
  signal.addEventListener("abort", () => {
    clearTimeout(landing);
    clearTimeout(leaving);
  });

  // the keyboard: the same answer that shows the ring. A key press is attention too, and the newest wins
  const keyed = (event: Event): void => {
    const at = event.target as HTMLElement | null;
    const one = at && at !== root ? (subjectOf(event) ?? at) : null;
    by.key = one && root.contains(one) && !layer.contains(one) && isByKey(one) ? one : null;
    by.keyAt = ++order;
    pick();
  };
  root.addEventListener("focusin", keyed, { signal });
  root.addEventListener("keydown", (event) => {
    if (!MODIFIER.test(event.key)) keyed(event);
  }, { signal });
  root.addEventListener("focusout", (event) => {
    if (event.relatedTarget && root.contains(event.relatedTarget as Node)) return; // the focus goes on inside: focusin says where
    by.key = null;
    pick();
  }, { signal });

  // the page moves its own choice, or adds and takes away what it frames
  const changes = new MutationObserver(() => {
    pick();
    // the page may have moved what is round the subject without a change of size: a link added before it
    if (subject) {
      go(subject, true);
      ink(subject);
    }
  });
  changes.observe(root, { attributes: true, attributeFilter: HOME_ATTRIBUTES, childList: true, subtree: true });
  signal.addEventListener("abort", () => changes.disconnect());
  // a new look or a new scheme changes what the words are drawn in, with no transition to say so
  const looks = new MutationObserver(() => void (subject && ink(subject)));
  looks.observe(page.documentElement, { attributes: true, subtree: true, attributeFilter: LOOK_ATTRIBUTES });
  view.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => void (subject && ink(subject)), { signal });
  signal.addEventListener("abort", () => looks.disconnect());
  // a scroller inside the region moves its subject without a resize
  // (the region's own scrolling is not: the layer scrolls with it)
  root.addEventListener("scroll", (event) => void (subject && event.target !== root && go(subject, true)), { capture: true, passive: true, signal });
  // the subject's own color transition is read at its end at once (colorOf). A parent's fade, or a fill's, is followed late: it is heard
  // when its transitionend reaches the region, so the marks may trail it by a few levels, never in the accent, and end on the right ink.
  // A change outside the region is not heard
  root.addEventListener("transitionend", (event) => void (subject && (event.target as Node | null)?.contains?.(subject) && /^(?:background-)?color$/.test((event as TransitionEvent).propertyName) && ink(subject)), { signal });

  pick();

  return {
    /** Puts the marks on an element of the region, as a script's own attention: the pointer and the keyboard still take them. */
    show(element: HTMLElement): void {
      if (!root.contains(element)) throw new Error("show() takes an element inside the region");
      by.script = element;
      pick();
    },
    /** Gives the marks back to the page: whoever is pointed at, or the chosen one. */
    reset(): void {
      by.script = null;
      pick();
    },
    /** The element the marks stand on, or none. */
    subject: (): HTMLElement | null => subject,
  };
});
