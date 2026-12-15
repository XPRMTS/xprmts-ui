import { ownId, putBack } from "../../behaviours/attributes.ts";
import { createLayer, type Reason } from "../../behaviours/dismiss.ts";
import { inOwnPixels, roomIn, stand } from "../../behaviours/floating.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount, isByKey } from "../../core/runtime/index.ts";
import type { Spring } from "../../core/spring.ts";
import { springs, times } from "../../tokens/motion.ts";
import { isBetween, isOnTheWay, mix, shareSeen, type Box } from "./aim.ts";

export const defaults = {
  /** Milliseconds a pointer rests on a word before its panel comes. */
  restMs: 60,
};

/** What it tells the page, on its root: which link is marked now, by its `href`. It is null where Back leads to a page that no link here goes to. */
export const events = { here: "xpui-navigation-menu-here" } as const;

/** Someone who goes to a panel may stop for a moment on the way, and may go round the corner of it. */
const PATIENCE_MS = { aiming: 110, away: times.tint, aimingAway: 300 } as const;
/** A press this soon after the panel came was meant to open it. */
const JUST_NOW_MS = 400;
/** As low as the ground begins and ends, in px: more than its two corners. */
const LEAST = 52;
/** How much narrower than it will be the ground begins: all the way, to the width of its word, would be 1. */
const BEGINS = 0.2;
/** How far the line draws together on its way from one panel to the next: all the way would be 1. */
const GATHERED = 0.7;
/** Between a word and the line under it, in px, as in the stylesheet. */
const BELOW = 3;

const WORDS = ".xpui-navigation-menu__title, .xpui-navigation-menu__text";
type Numbers = Readonly<Record<string, number>>;

interface Entry {
  readonly li: HTMLElement;
  readonly item: HTMLElement;
  readonly word: HTMLElement;
  /** None for a plain link. */
  readonly panel: HTMLElement | null;
  readonly parts: readonly HTMLElement[];
  /** Where the panel and its words stand when it is open, in px of the window, or of the root where it stands on the page. */
  end: Box;
  words: readonly Box[];
  /** Its words have begun to come. */
  isOn: boolean;
}

const nowhere: Box = { left: 0, top: 0, right: 0, bottom: 0 };
const pxOf = (length: string): number => parseFloat(length) || 0;
const isSame = (a: Box, b: Box): boolean => a.left === b.left && a.top === b.top && a.right === b.right && a.bottom === b.bottom;

/**
 * One panel for all entries. Its ground is one element that goes from entry to entry and changes its size, and no clip cuts
 * anything: the words stand still where they belong, and are seen only where the ground is under them (`shareSeen`).
 * The accent line lies under the word of the page someone is on. For a panel it runs to the panel's edge, and home afterwards.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const page = root.ownerDocument;
  const view = page.defaultView!;
  const find = (name: string, within: ParentNode = root): HTMLElement | null => within.querySelector(`.xpui-navigation-menu__${name}`);
  const ground = find("ground")!;
  const sheet = find("sheet")!;
  const line = find("line")!;
  const bar = root.closest<HTMLElement>("[data-xpui-bar]") ?? find("list")!;
  const stands = !ground.hasAttribute("popover");
  const entries = [...root.querySelectorAll<HTMLElement>(".xpui-navigation-menu__entry")].map((li): Entry => {
    const panel = find("panel", li);
    const parts = [...(panel?.querySelectorAll<HTMLElement>(".xpui-navigation-menu__part") ?? [])];
    return { li, item: find("item", li)!, word: find("word", li)!, panel, parts, end: nowhere, words: [], isOn: false };
  });
  const withPanel = entries.filter(({ panel }) => panel);

  let open: Entry | undefined;
  let isAbove = false;
  let isOut = false; // the line has left its word, and the ground is there or on its way
  let isPinned = false; // a press opened it: it does not go with the pointer
  let cameAt = -Infinity;
  let shut: Entry | undefined; // closed by a press, while the pointer is still on it
  let corner = 0;
  let high = 0; // the line

  putBack(signal, [
    [root, "data-xpui-live", "data-xpui-away"],
    ...withPanel.map(({ item }) => [item, "popovertarget", "aria-expanded", "aria-controls"] as const),
    ...withPanel.map(({ panel }) => [panel, "popover", "id", "inert", "hidden", "data-xpui-on", "data-xpui-switching"] as const),
  ]);

  /**
   * `t`: how far the two ends of the line, and its height, have come from home (0) to the panel (1). `gathered`: how far they have
   * drawn together on the panel, to where the word is that it goes to. `fade`: the words of an entry.
   */
  const start: Numbers = {
    left: 0, top: 0, right: 0, bottom: 0, shown: 0,
    homeLeft: 0, homeRight: 0, homeTop: 0, lit: 0,
    tLeft: 0, tRight: 0, tTop: 0, gathered: 0, wordLeft: 0, wordRight: 0,
    ...Object.fromEntries(withPanel.map((_, i) => [`fade${i}`, 0])),
  };
  const goals: Record<string, number> = { ...start };
  const move = createSprings<string>({ root, motion, signal }, start, draw);
  const now = (name: string): number => move.now[name]!;
  function ease(targets: Numbers, spring: Spring): void {
    Object.assign(goals, targets);
    move.to(targets, spring);
  }
  function put(values: Numbers): void {
    Object.assign(goals, values);
    move.set(values);
  }
  /** An end that goes outward leads, and the other one follows: so it stretches on its way. */
  function reach(targets: Numbers, quick: Spring, slow: Spring): void {
    for (const [name, value] of Object.entries(targets)) {
      const isOutward = /right/i.test(name) ? value > now(name) : value < now(name);
      ease({ [name]: value }, isOutward ? quick : slow);
    }
  }
  const isStill = (): boolean => Object.entries(goals).every(([name, goal]) => now(name) === goal);
  const groundNow = (): Box => ({ left: now("left"), top: now("top"), right: now("right"), bottom: now("bottom") });

  // --- where things are ---

  /** What one px of the root is on the screen, and where the count begins. */
  function scale(): { readonly by: number; readonly x: number; readonly y: number } {
    if (!stands) return { by: root.currentCSSZoom ?? 1, x: 0, y: 0 };
    const box = root.getBoundingClientRect();
    const by = box.width / root.offsetWidth || 1;
    return { by, x: box.left / by, y: box.top / by };
  }
  function boxOf(at: Element): Box {
    const { by, x, y } = scale();
    const { left, top, right, bottom } = inOwnPixels(at.getBoundingClientRect(), by);
    return { left: left - x, top: top - y, right: right - x, bottom: bottom - y };
  }
  /** On whole pixels of the screen, whatever its scale is. */
  function onPixels(): (value: number) => number {
    const dots = view.devicePixelRatio * scale().by || 1;
    return (value) => Math.round(value * dots) / dots;
  }
  const here = (): Entry | undefined => entries.find(({ li }) => li.hasAttribute("data-xpui-here"));
  /** Where the line lies under a word. Nowhere, where the word is not shown, as on a phone. */
  function homeOf(entry: Entry | undefined): { homeLeft: number; homeRight: number; homeTop: number } | undefined {
    if (!entry || entry.word.getClientRects().length === 0) return undefined;
    const { left, right, bottom } = boxOf(entry.word);
    return { homeLeft: left, homeRight: right, homeTop: bottom + BELOW };
  }

  /** Below the whole bar, in the middle under its word where there is room. */
  function place(entry: Entry): void {
    const panel = entry.panel!;
    const { left, right } = boxOf(entry.item);
    const { top, bottom } = boxOf(bar);
    const css = view.getComputedStyle(panel);
    const room = stands ? { left: 0, top: -Infinity, right: root.offsetWidth, bottom: Infinity } : roomIn(view.visualViewport!, 8, scale().by);
    panel.style.maxHeight = "";
    const { offsetWidth: width, offsetHeight: height } = panel;
    const gap = pxOf(css.scrollMarginTop);
    // Switching between lists of different lengths must not send the sheet
    // through the bar. Scroll the longer list if this side has room for rows.
    const switching = !!open && open !== entry && !stands;
    const available = (isAbove ? top - room.top : room.bottom - bottom) - gap;
    const keepSide = switching && available >= Math.min(240, height);
    const found = stand({ left, top, right, bottom }, { width, height }, room, {
      side: keepSide && isAbove ? "above" : "below",
      align: "center",
      gap,
      most: keepSide ? available : Infinity,
      rtl: css.direction === "rtl",
    });
    const on = onPixels();
    const end = (entry.end = { left: on(found.left), top: on(found.top), right: on(found.left + width), bottom: on(found.top + found.height) });
    isAbove = found.side === "above";
    panel.style.left = `${end.left}px`;
    panel.style.top = `${end.top}px`;
    panel.toggleAttribute("data-xpui-low", found.height < height);
    if (found.height < height) panel.style.maxHeight = `${end.bottom - end.top}px`;
    entry.words = entry.parts.map((part) => {
      const inner = part.children[0] as HTMLElement;
      const { paddingTop, paddingBottom } = view.getComputedStyle(inner);
      // a row is as wide as its words, and no wider: one that begins at the left is whole while the right edge is still on its way.
      // The first and the last part have a line from edge to edge
      const words = inner.matches(".xpui-navigation-menu__row") ? [...inner.querySelectorAll<HTMLElement>(WORDS)] : [];
      const x = end.left + part.offsetLeft;
      const y = end.top + part.offsetTop;
      return {
        left: x + (words.length > 0 ? Math.min(...words.map(({ offsetLeft }) => offsetLeft)) : 0),
        top: y + pxOf(paddingTop),
        right: x + (words.length > 0 ? Math.max(...words.map(({ offsetLeft, offsetWidth }) => offsetLeft + offsetWidth)) : part.offsetWidth),
        // in a window that is too low for it, the last rows are past its edge and scroll
        bottom: Math.min(y + part.offsetHeight, end.bottom) - pxOf(paddingBottom),
      };
    });
  }

  // --- how it looks ---

  const write = (on: HTMLElement, box: Numbers): void => {
    for (const [name, value] of Object.entries(box)) on.style.setProperty(name, `${value}px`);
  };

  function draw(): void {
    const on = onPixels();
    const exact = groundNow();
    const edges = { left: on(exact.left), top: on(exact.top), right: on(exact.right), bottom: on(exact.bottom) };
    write(sheet, { left: edges.left, top: edges.top, width: edges.right - edges.left, height: edges.bottom - edges.top });
    sheet.style.opacity = String(now("shown"));

    // Only a full dismissal fades the old rows. A switch keeps the sheet moving
    // but gives its entire surface to the new panel in the same frame.
    for (const [i, entry] of withPanel.entries()) {
      const fade = now(`fade${i}`);
      if (entry === open) continue;
      if (fade === 0) hidePanel(entry);
      else seen(entry, fade, edges);
    }
    if (open && now(fadeOf(open)) > 0) {
      if (!open.isOn) {
        open.isOn = true;
        open.panel!.setAttribute("data-xpui-on", "");
      }
      seen(open, now(fadeOf(open)), edges);
    }

    const [tLeft, tRight, tTop] = [now("tLeft"), now("tRight"), now("tTop")];
    const gathered = now("gathered");
    const left = on(mix(now("homeLeft"), mix(edges.left + corner, now("wordLeft"), gathered), tLeft));
    const right = on(mix(now("homeRight"), mix(edges.right - corner, now("wordRight"), gathered), tRight));
    write(line, { left, top: on(mix(now("homeTop"), isAbove ? edges.bottom - high : edges.top, tTop)), width: Math.max(0, right - left) });
    line.style.setProperty("--xpui-navigation-menu-soft", String(Math.min(tLeft, tRight)));
    line.style.opacity = String(now("lit"));

    // half way, the line opens out again
    if (goals.gathered === GATHERED && gathered > GATHERED * 0.8) ease({ gathered: 0 }, springs.turn);

    // the line is back under its word, where the stylesheet draws the same one
    if (isOut && !open && now("shown") === 0 && isStill()) end();
  }

  const fadeOf = (entry: Entry): string => `fade${withPanel.indexOf(entry)}`;
  function seen(entry: Entry, fade: number, edges: Box): void {
    // Images, scroll indicators and focus rings also belong inside the moving sheet.
    const { left, right, top, bottom } = entry.end;
    const clip = [edges.top - top, right - edges.right, bottom - edges.bottom, edges.left - left];
    entry.panel!.style.clipPath = clip.some((d) => d > 0)
      ? `inset(${clip.map((d) => Math.max(0, d) + "px").join(" ")} round ${corner}px)`
      : "";
    entry.parts.forEach((part, i) => {
      const share = fade * shareSeen(entry.words[i]!, edges, entry.end);
      part.style.opacity = String(share);
    });
  }

  function hidePanel(entry: Entry): void {
    const panel = entry.panel!;
    entry.isOn = false;
    panel.removeAttribute("data-xpui-on");
    if (stands) panel.setAttribute("hidden", "");
    else if (panel.matches(":popover-open")) panel.hidePopover();
  }

  /** The line leaves the stylesheet's hands. Without a word to come from, it is born in the middle of the one it goes to. */
  function begin(from: Entry | undefined, to: Entry): void {
    if (!stands) ground.showPopover();
    high = line.offsetHeight;
    root.setAttribute("data-xpui-away", "");
    const { left, right, bottom } = boxOf(to.word);
    put({ ...(homeOf(from) ?? { homeLeft: (left + right) / 2, homeRight: (left + right) / 2, homeTop: bottom + BELOW }), lit: homeOf(from) ? 1 : 0 });
    isOut = true; // only now: until here it has nowhere to go, and would be back already
    if (!stands) for (const within of new Set([page, root.getRootNode()])) gone.observe(within, { childList: true, subtree: true });
  }
  function end(): void {
    isOut = false;
    gone.disconnect();
    if (ground.matches(":popover-open")) ground.hidePopover();
    root.removeAttribute("data-xpui-away");
  }
  /** Taken off the page, perhaps to be put back: the browser has closed the ground and the panel, and says so to nobody. It is as at the start. */
  function startOver(): void {
    if (stands || !isOut || ground.matches(":popover-open")) return;
    forget();
    open = shut = undefined;
    end();
    for (const entry of withPanel) {
      hidePanel(entry);
      putAway(entry);
    }
    put(start);
  }
  const gone = new view.MutationObserver(startOver); // it hears the page only while the line is out

  // --- opening and closing ---

  const layers = new Map(stands ? [] : withPanel.map((entry) => [entry, createLayer({ panel: entry.panel!, signal }, { close: (reason) => asked(entry, reason), focus: "opener" })]));
  let isOurs = false; // the last press, or the last move of the focus, was in here
  function asked(entry: Entry, reason: Reason): void {
    if (entry !== open || (isOurs && (reason === "outside" || reason === "left"))) return;
    if (reason === "escape") shut = entry;
    close();
  }

  function show(entry: Entry, { pinned = false, atOnce = false } = {}): void {
    startOver();
    forget();
    isPinned = pinned;
    if (open === entry || signal.aborted) return;
    const panel = entry.panel!;
    cameAt = performance.now();
    if (!isOut) begin(here(), entry);

    panel.removeAttribute("hidden");
    panel.removeAttribute("inert");
    if (!stands && !panel.matches(":popover-open")) panel.showPopover();
    panel.toggleAttribute("data-xpui-switching", !!open && !atOnce);
    entry.item.setAttribute("aria-expanded", "true");
    place(entry);
    corner = pxOf(view.getComputedStyle(sheet).borderTopLeftRadius);
    const before = open;
    open = entry;
    if (before) leave(before);
    shut = undefined;

    const { left, top, right, bottom } = entry.end;
    if (now("shown") === 0) {
      // it begins a little narrower, in the middle of its place, and unrolls from the bar. Any narrower, and its words would have to wait
      const item = boxOf(entry.item);
      const low = Math.min(LEAST, bottom - top);
      put({ left: mix(left, item.left, BEGINS), right: mix(right, item.right, BEGINS), ...(isAbove ? { top: bottom - low, bottom } : { top, bottom: top + low }) });
    }
    // the line goes ahead to the next word, and opens out again as the new words come
    const word = boxOf(entry.word);
    const ends = { wordLeft: word.left, wordRight: word.right };
    if (now("gathered") === 0) put(ends);
    else ease(ends, springs.touch);
    if (before && !atOnce) ease({ gathered: GATHERED }, springs.touch);
    for (const [i, other] of withPanel.entries()) {
      if (other === entry) entry.isOn ? ease({ [`fade${i}`]: 1 }, springs.track) : put({ [`fade${i}`]: 1 });
      else {
        hidePanel(other);
        put({ [`fade${i}`]: 0 });
      }
    }
    if (atOnce) put({ ...entry.end, shown: 1, lit: 1, tLeft: 1, tRight: 1, tTop: 1 });
    else {
      ease({ shown: 1, lit: 1 }, springs.touch);
      reach({ left, right }, springs.touch, springs.sheet);
      ease({ top, bottom }, springs.sheet);
      ease({ tLeft: 1, tRight: 1, tTop: 1 }, springs.turn);
    }
    layers.get(entry)?.open();
  }

  let isHandedBack = false; // the focus moves, and nobody has moved it
  /** The focus goes back to its word, if it was in the panel. After Escape or a press also from elsewhere in the menu, or from nowhere: never out of a field. */
  function leave(entry: Entry): void {
    const has = page.activeElement;
    const isFree = !has || has === page.body || root.matches(":focus-within");
    isHandedBack = true;
    if (entry.panel!.matches(":focus-within") || (shut === entry && isFree)) entry.item.focus({ preventScroll: true });
    isHandedBack = false;
    putAway(entry);
  }
  function putAway(entry: Entry): void {
    layers.get(entry)?.closed();
    entry.panel!.setAttribute("inert", "");
    entry.item.setAttribute("aria-expanded", "false");
  }

  /** It rolls back up and goes out, and its words with it, so there is never an empty panel. */
  function close(): void {
    forget();
    if (!open || stands) return;
    const entry = open;
    open = undefined;
    leave(entry);
    const { top, bottom } = entry.end;
    const low = Math.min(LEAST, bottom - top);
    ease({ shown: 0, ...Object.fromEntries([...withPanel.keys()].map((i) => [`fade${i}`, 0])) }, springs.touch);
    ease(isAbove ? { top: bottom - low } : { bottom: top + low }, springs.sheet);
    ease({ tLeft: 0, tRight: 0, tTop: 0, gathered: 0 }, springs.follow);
    if (!homeOf(here())) ease({ lit: 0 }, springs.touch);
  }

  // --- a pointer ---

  const isIn = (event: Event): boolean => event.composedPath().includes(root);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let wants: Entry | "away" | undefined;
  let trail: readonly { readonly x: number; readonly y: number; readonly at: number }[] = [];
  function forget(): void {
    clearTimeout(timer);
    timer = wants = undefined;
  }
  /** `afresh`: each move puts it off again. */
  function wait(what: Entry | "away", ms: number, afresh: boolean): void {
    if (wants === what && !afresh) return;
    forget();
    wants = what;
    timer = setTimeout(() => (what === "away" ? close() : show(what)), ms);
  }

  function hover(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    const path = event.composedPath();
    const on = entries.find(({ item }) => path.includes(item));
    if (on !== shut) shut = undefined;
    const { by, x, y } = scale();
    const at = { x: event.clientX / by - x, y: event.clientY / by - y, at: event.timeStamp };
    // where it came from, about a tenth of a second ago: the last move alone is too short to tell
    trail = [...trail.filter((then) => at.at - then.at < times.press), at];
    if (!open) return on?.panel && on !== shut ? wait(on, options.restMs, false) : forget();
    if (on === open || path.includes(open.panel!) || isBetween(at, boxOf(open.item), open.end)) return forget();
    const isAiming = isOnTheWay(trail[0]!, at, open.end);
    if (on?.panel) return wait(on, isAiming ? PATIENCE_MS.aiming : options.restMs, isAiming);
    if (isPinned || stands) return forget();
    wait("away", isAiming ? PATIENCE_MS.aimingAway : PATIENCE_MS.away, isAiming);
  }
  page.addEventListener("pointermove", (event) => void ((open || wants || shut || isIn(event)) && hover(event)), { signal, passive: true });
  page.documentElement.addEventListener("pointerleave", () => {
    if (!open) forget();
    else if (!isPinned && !stands) wait("away", PATIENCE_MS.aimingAway, false);
  }, { signal });

  // --- a press, and the keys ---

  // the window hears them before the layers do
  for (const type of ["pointerdown", "focusin"]) view.addEventListener(type, (event) => void (isOurs = isIn(event)), { signal, capture: true, passive: true });

  root.addEventListener("click", (event) => {
    const path = event.composedPath();
    const entry = withPanel.find(({ item }) => path.includes(item));
    if (entry) {
      if (entry !== open) return show(entry, { pinned: true });
      if (!isPinned && performance.now() - cameAt < JUST_NOW_MS) return void (isPinned = true);
      shut = entry;
      return close();
    }
    const link = path.find((at): at is HTMLAnchorElement => (at as Element).localName === "a");
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (!link.target && link.origin === view.location.origin) goTo(link);
    close();
  }, { signal });

  root.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.isComposing) return;
    const { key } = event;
    const at = event.target as HTMLElement;
    const entry = withPanel.find(({ li }) => li.contains(at));
    if (!entry) return;
    // held down, it would open and close all the time
    if (key === "Enter" && event.repeat && at === entry.item) return event.preventDefault();
    if (key !== "ArrowDown" && key !== "ArrowUp") return;
    const rows = [...entry.panel!.querySelectorAll<HTMLElement>("a")];
    const i = rows.indexOf(at);
    event.preventDefault();
    if (key === "ArrowDown") {
      show(entry, { pinned: true });
      rows[Math.min(i + 1, rows.length - 1)]?.focus();
    } else if (i >= 0) (rows[i - 1] ?? entry.item).focus();
  }, { signal });

  // with a panel open, the keyboard takes it along from word to word
  root.addEventListener("focusin", ({ target }) => {
    if (!open || isHandedBack || open.li.contains(target as Node) || !isByKey(target as Element)) return;
    const entry = entries.find(({ item }) => item === target);
    if (entry?.panel) show(entry, { pinned: true });
    else close();
  }, { signal });

  // --- the page someone is on ---

  const links = (): HTMLAnchorElement[] => [...root.querySelectorAll("a")];
  const isMarked = (link: HTMLAnchorElement): boolean => link.getAttribute("aria-current") === "page";
  function mark(link: HTMLAnchorElement | undefined): void {
    for (const { li } of entries) li.toggleAttribute("data-xpui-here", link !== undefined && li.contains(link));
    for (const other of links()) {
      if (other === link) other.setAttribute("aria-current", "page");
      else other.removeAttribute("aria-current");
    }
    root.dispatchEvent(new CustomEvent(events.here, { bubbles: true, detail: { href: link?.getAttribute("href") ?? null } }));
  }

  /** A pressed link is marked before its page is there. What was marked at this address until then, in case someone comes back to it. */
  let left: { readonly address: string; readonly link: HTMLAnchorElement | undefined } | undefined;
  function goTo(link: HTMLAnchorElement): void {
    const address = view.location.href;
    if (left?.address !== address) left = { address, link: links().find(isMarked) };
    setHere(link);
  }
  // the browser may keep a page as it was when someone left it, and wake it up on Back. A site that changes pages by itself has another address by then
  view.addEventListener("pageshow", ({ persisted }) => {
    if (!persisted || !left || left.address !== view.location.href) return;
    mark(left.link);
    left = undefined;
    const home = homeOf(here());
    if (isOut) put(home ?? { lit: 0 });
  }, { signal });

  function setHere(link: HTMLAnchorElement): void {
    const entry = entries.find(({ li }) => li.contains(link));
    if (!entry || isMarked(link)) return;
    const before = here();
    mark(link);
    const home = homeOf(entry);
    if (before === entry || !home) return;
    // at the panel it has left its old word already, and goes to the new one from there
    if (isOut && now("tLeft") > 0.98 && now("tRight") > 0.98) return put({ ...home, lit: 1 });
    if (!isOut) begin(before, entry);
    const { homeTop, ...ends } = home;
    ease({ homeTop, lit: 1 }, springs.turn);
    reach(ends, springs.turn, springs.sheet);
  }

  // --- the window changes ---

  /** Everything goes along with the page, at once. */
  function follow(): void {
    if (!isOut) return;
    const home = homeOf(here());
    if (home) put(home);
    if (!open) return;
    const { bottom, top } = root.getBoundingClientRect();
    if (!stands && (root.getClientRects().length === 0 || bottom < 0 || top > view.innerHeight)) return close();
    const was = open.end;
    place(open);
    const is = open.end;
    if (isSame(was, is)) return;
    const drawn = groundNow();
    if (isSame(drawn, was)) return put({ ...is });
    // it is under way: it goes on from where it is on the page
    put({ left: drawn.left + is.left - was.left, top: drawn.top + is.top - was.top, right: drawn.right + is.right - was.right, bottom: drawn.bottom + is.bottom - was.bottom });
    ease({ ...is }, springs.sheet);
  }
  if (!stands) view.addEventListener("scroll", ({ target }) => void (root.contains(target as Node) || follow()), { signal, capture: true, passive: true });
  view.addEventListener("resize", follow, { signal });

  // --- from the markup to one ground ---

  const first = stands ? withPanel.find(({ panel }) => !panel!.hasAttribute("hidden")) : undefined;
  for (const { item, panel } of withPanel) {
    item.setAttribute("aria-controls", ownId(panel!));
    item.setAttribute("aria-expanded", "false");
    item.removeAttribute("popovertarget");
    if (!stands) panel!.popover = "manual";
  }
  root.setAttribute("data-xpui-live", "");

  if (stands) {
    /** Its room on the page is that of the tallest panel, so that nothing around it moves. */
    const makeRoom = (): void => {
      for (const { panel } of withPanel) panel!.removeAttribute("hidden");
      root.style.setProperty("--xpui-navigation-menu-room", `${Math.max(0, ...withPanel.map(({ panel }) => panel!.offsetHeight))}px`);
      for (const entry of withPanel) if (entry !== open) hidePanel(entry);
    };
    makeRoom();
    if (first) show(first, { atOnce: true });
    let wide = root.offsetWidth;
    const sizes = new view.ResizeObserver(() => {
      if (root.offsetWidth === wide) return;
      wide = root.offsetWidth;
      makeRoom();
      follow();
    });
    sizes.observe(root);
    signal.addEventListener("abort", () => sizes.disconnect());
  }

  signal.addEventListener("abort", () => {
    forget();
    gone.disconnect();
    open = undefined;
    for (const entry of withPanel) {
      if (!stands) hidePanel(entry);
      entry.panel!.removeAttribute("style");
      for (const part of entry.parts) part.style.removeProperty("opacity");
    }
    if (!stands && ground.matches(":popover-open")) ground.hidePopover();
    for (const on of [sheet, line]) on.removeAttribute("style");
    root.style.removeProperty("--xpui-navigation-menu-room");
  });

  return {
    get isOpen() {
      return open !== undefined;
    },
    /** Opens the panel of the entry with this number, counted from 0 among all entries. It leaves the focus where it is. */
    open(number = entries.indexOf(withPanel[0]!)): void {
      const entry = entries[number];
      if (entry?.panel) show(entry, { pinned: true });
    },
    close,
    /** Someone has gone to another page without pressing a link in here: the line runs to it. `isOnTheWay`: a link elsewhere was pressed, and the page is still the old one. */
    setHere(href: string, isOnTheWay = false): void {
      const link = links().find((at) => at.getAttribute("href") === href);
      if (!isOnTheWay) left = undefined;
      if (link) isOnTheWay ? goTo(link) : setHere(link);
    },
  };
});
