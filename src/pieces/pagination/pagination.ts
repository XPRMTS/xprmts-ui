import { createLight } from "../../behaviours/light.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { SEEN_MS, type Point } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { fill, patternOf } from "./addresses.ts";
import { airFor, atRest, bladeOf, clamp, fewOf, firstOn, line, MOST, openedAt, openIn, under, type Blade, type Row } from "./blades.ts";
import { createField } from "./field.ts";

export interface PaginationOptions {
  /** The page it starts on; in a row of names which one, from 1. Left out, it is the link the markup marks with `aria-current`. */
  page: number;
  /** How many there are. Left out, as many as the markup has links. A row of names always counts its own. */
  pages: number;
  /** "names": the blades have words on them. */
  says: string;
  /** The address of a page, with {page} where its number goes. Left out, it is read from the links in the markup. */
  href: string;
  /** For a screen reader: the name of a blade, what it hears once you are there, and the name of the field with the number. */
  name: string;
  said: string;
  asks: string;
}

/** Nothing given is 0 or empty: then what the markup says counts. */
export const defaults: PaginationOptions = {
  page: 0,
  pages: 0,
  says: "numbers",
  href: "",
  name: "Page {page}",
  said: "Page {page} of {pages}",
  asks: "Page, of {pages}",
};

/** Sliding this far above or below the row takes it back. */
const AWAY = { above: 110, below: 90 };
/** Figures typed within this time of each other are one number. */
const TYPING = 900;
/** Once the finger has rested this long, it is read from what is drawn: what you see is what you hit. While it moves, the map it moves over holds still. */
const PAUSE = 90;
/** A hand that presses twice in one place moves this much. */
const STILL = 4;
/** Outside corner, gap and the rest come from the stylesheet. The corner at a cut never changes. */
const CUT = 2;
/** How far the blade under the finger stands up, and the three next to it. */
const LEAN = [1, 0.42, 0.17, 0.05];
/** The blade with the name you are on is this much wider than its word. */
const WIDER = 16;

const isModified = (event: MouseEvent | KeyboardEvent): boolean => event.ctrlKey || event.metaKey || event.altKey || event.shiftKey;

/**
 * Every page is a link in one row. Point, slide or use the keys, and the page there opens; let go, or press Enter, and you
 * are on it. Ctrl-click, the middle button and the menu stay the browser's.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const strip = root.querySelector<HTMLElement>(".xpui-pagination__strip")!;
  const set = root.querySelector<HTMLElement>(".xpui-pagination__set")!;
  const [now, all, said, back, on] = [".xpui-pagination__now", ".xpui-pagination__all", ".xpui-pagination__said", '[rel="prev"]', '[rel="next"]'].map((part) => root.querySelector<HTMLElement>(part));
  const view = root.ownerDocument.defaultView!;
  const named = options.says === "names";
  let blades: HTMLAnchorElement[] = [];
  let words: HTMLElement[] = [];
  let count = 0;
  let pages = 0;
  let figures = 2;
  const take = (): void => {
    blades = [...strip.querySelectorAll<HTMLAnchorElement>("a")];
    words = blades.map((blade) => blade.querySelector<HTMLElement>("span")!);
    count = blades.length;
  };
  take();

  // what the page says in its markup holds, unless an option says otherwise
  const marked = Math.max(0, blades.findIndex((blade) => blade.hasAttribute("aria-current")));
  const written = new Map(named ? [] : blades.map((blade, i): [number, string] => [Number(words[i]!.textContent) || i + 1, blade.getAttribute("href") ?? ""]));
  const pattern = options.href || patternOf(written) || "?page={page}";
  const addressOf = (its: number): string => (options.href ? undefined : written.get(its)) ?? fill(pattern, its, pages);
  // a full row can stand for more pages than it has links, and then the words beside it say how many
  const linked = named || count < MOST ? count : Math.max(count, Number(all?.textContent) || 0);

  const make = (name: string): HTMLElement => {
    const element = root.ownerDocument.createElement("span");
    element.className = `xpui-pagination__${name}`;
    element.ariaHidden = "true";
    return element;
  };
  // as wide as the outside corner: a changed token changes its size, and that is heard
  const gauge = make("gauge");
  const glow = make("glow");
  const light = createLight([{ layer: glow, on: "accent" }], signal);

  let page = 1;
  let current = 0;
  let hot = -1; // the blade pointed at
  let aim = page; // and the page on it
  let shown = "";
  let finger = 0;
  let along = 0;
  let by: "mouse" | "thumb" | "keys" = "mouse";
  let touching: { readonly id: number; readonly x: number; readonly scroll: number; readonly since: number } | undefined;
  let at: Point | undefined; // where the light is
  let away = false;
  let isOver = false; // a real pointer is on the row
  let handled = false; // this press has been answered, so the click that follows it has not to be
  let left: number | undefined; // the page this document showed when a link led away from it
  let ours = false; // a click of our own, for the browser to follow
  let isLanding = false; // a short tap: the page is chosen, and its blade is still open
  let landing: ReturnType<typeof setTimeout> | undefined;
  let typed = { text: "", time: -TYPING };
  let pause: ReturnType<typeof setTimeout> | undefined;
  let chosen: number | undefined; // where a mouse made its choice. The new page is open under it until it leaves

  let row: Row = { space: 0, gap: 0, open: 0, needs: 0, current, count };
  let rest: Blade[] = [];
  let drawn: Blade[] = []; // where every blade is, or is on its way to
  let map: Blade[] = []; // and what the finger is read from
  let names: number[] = [];
  let hasNumbers = false; // on every blade
  let rise = 0;
  let measured = "";
  let corner = 0;
  let height = 0;
  let scale = 1;
  let swipes = false;

  const isRtl = (): boolean => strip.matches(":dir(rtl)");
  const pageOn = (i: number): number => (i === hot ? aim : i === current ? page : firstOn(i, pages, count));

  const start: Record<string, number> = {};
  for (let i = 0; i < Math.max(count, MOST); i++) Object.assign(start, { [`x${i}`]: 0, [`w${i}`]: 0, [`up${i}`]: 0 });
  const moving = createSprings({ root, motion, signal }, start, draw);

  function draw(values: Readonly<Record<string, number>>): void {
    if (at) light.follow(at);
    blades.forEach(({ style }, i) => {
      const [x, up] = [values[`x${i}`]!, values[`up${i}`]!];
      const width = Math.max(0.6, values[`w${i}`]!);
      // a wide blade at an end has the outside corner itself. A thin one can't, so it is shorter, and the row has it
      const slim = clamp(1 - (width - 8) / 12, 0, 1);
      const edge = Math.min(x, row.space - x - width) + width / 2;
      const short = edge < corner ? (corner - Math.sqrt(corner ** 2 - (corner - edge) ** 2)) * slim : 0;
      const end = corner < CUT ? corner : Math.max(CUT, corner * (1 - slim));
      const lifted = clamp((up - 8) / 8, 0, 1); // one that stands up far is rounder at the top
      const [first, last] = [i === 0 ? end : CUT, i === count - 1 ? end : CUT];
      const round = (low: number): string => `${Math.max(low, Math.min(low + (Math.min(8, corner) - low) * lifted, width / 2)).toFixed(1)}px`;
      style.transform = `translate(calc(${x.toFixed(2)}px * var(--xpui-pagination-way)), ${(short - up).toFixed(2)}px)`;
      style.width = `${width.toFixed(2)}px`;
      style.height = `${(height - 2 * short + up).toFixed(2)}px`;
      style.borderStartStartRadius = round(first);
      style.borderStartEndRadius = round(last);
      style.borderEndStartRadius = `${first.toFixed(1)}px`;
      style.borderEndEndRadius = `${last.toFixed(1)}px`;
    });
  }

  const widest = (open: number): Blade[] => (named ? line(names.map((width, i) => (i === open ? width + WIDER : width)), row.gap) : atRest(row));

  /** The row with the blade pointed at open under the finger. One that shows its number is wide enough as it is. */
  function opened(i: number): Blade[] {
    if (named) return widest(i);
    if (hasNumbers) return rest;
    return openedAt(row, i, finger, along, i === current ? row.open : (by === "thumb" ? 14 * figures + 6 : 12 * figures + 4) * scale);
  }

  /** Sends every blade to its place. */
  function place(blade: Blade[], isAtOnce = false): void {
    drawn = blade;
    const up = by === "keys" ? 0 : by === "thumb" && !named ? 34 : rise * scale; // 34px is the room kept above it
    const to: Record<string, number> = {};
    blade.forEach(({ x, width }, i) => {
      const lean = i === hot && by === "thumb" ? 1 : hot < 0 || hot === current || i === current ? 0 : (LEAN[Math.abs(i - hot)] ?? 0);
      Object.assign(to, { [`x${i}`]: x, [`w${i}`]: width, [`up${i}`]: up * lean });
    });
    if (isAtOnce) moving.set(to);
    else moving.to(to, springs.track);
  }

  function step(link: HTMLElement | null | undefined, to: number): void {
    if (!link) return;
    const isEnd = to < 1 || to > pages;
    link.setAttribute("aria-disabled", String(isEnd));
    // without its address it would lose the focus, and the keys would start again from the top of the page
    link.setAttribute("tabindex", "0");
    if (isEnd) link.removeAttribute("href");
    else link.setAttribute("href", addressOf(to));
  }

  /** Says what is what: in the words, the addresses and the names. Only when something changed. */
  function paint(): void {
    const is = [page, hot, aim, by, isLanding].join();
    if (is === shown) return;
    shown = is;
    root.setAttribute("data-xpui-by", by);
    blades.forEach((blade, i) => {
      const its = pageOn(i);
      const isHere = its === page;
      const state = i === hot && (!isHere || isLanding) ? "hot" : hot >= 0 && hot !== current && i !== current && Math.abs(i - hot) === 1 ? "near" : "";
      blade.setAttribute("data-xpui-is", state);
      blade.setAttribute("tabindex", i === (by === "keys" && hot >= 0 ? hot : current) ? "0" : "-1");
      if (isHere) blade.setAttribute("aria-current", "page");
      else blade.removeAttribute("aria-current");
      if (named) return;
      words[i]!.textContent = String(its);
      blade.setAttribute("href", addressOf(its));
      blade.setAttribute("aria-label", fill(options.name, its, pages));
    });
    if (now) now.textContent = String(page);
    field?.show();
    if (all) all.textContent = String(pages);
    step(back, page - 1);
    step(on, page + 1);
  }

  /** Nothing is pointed at: back to rest. */
  function off(): void {
    clearTimeout(landing);
    clearTimeout(pause);
    isLanding = false;
    chosen = undefined;
    hot = -1;
    aim = page;
    by = "mouse";
    paint();
    place((map = rest));
  }

  /** In a row that is swiped, brings a blade into view, with something of its neighbours. */
  function show(i: number, isAtOnce = motion.reduced): void {
    const { x, width } = rest[i]!;
    const [from, room] = [Math.abs(set.scrollLeft), set.clientWidth];
    if (!swipes || (x - 2 * WIDER >= from && x + width + 2 * WIDER <= from + room)) return;
    set.scrollTo({ left: (x + (width - room) / 2) * (isRtl() ? -1 : 1), behavior: isAtOnce ? "instant" : "smooth" });
  }

  const styled = (element: HTMLElement): CSSStyleDeclaration => view.getComputedStyle(element);
  /** Read each time a pointer comes to the row: whoever changes it while the piece is there sees it at once. */
  const readRise = (): void => void (rise = parseFloat(styled(root).getPropertyValue("--xpui-pagination-rise")) || 0);

  function measure(isAtOnce = true): void {
    const widthOf = (element: HTMLElement): number => parseFloat(styled(element).width); // to the fraction of a pixel
    const gap = parseFloat(styled(strip).columnGap) || 0;
    const number = (element: HTMLElement, name: string): number => parseFloat(styled(element).getPropertyValue(`--xpui-pagination-${name}`)) || 0;
    let space = widthOf(strip);
    if (named) {
      names = words.map(widthOf);
      const whole = (): number => names.reduce((sum, width) => sum + width + gap, WIDER - gap);
      swipes = whole() > set.clientWidth;
      const air = swipes ? airFor(names.map((width, i) => (i === current ? width + WIDER : width)), gap, set.clientWidth) : 0;
      names = names.map((width) => width + air);
      space = whole();
      root.toggleAttribute("data-xpui-swipes", swipes);
    }
    if (!(space > 0) || strip.offsetHeight === 0) return; // not on show yet: its size is heard when it is
    hasNumbers = !named && number(blades[0]!, "number") === 1;
    scale = named ? 1 : number(strip, "scale") || 1;
    const is = [space, strip.offsetHeight, gauge.offsetWidth, scale, hasNumbers, pages, gap, ...names].join();
    if (is === measured) return;
    measured = is;
    height = strip.offsetHeight;
    corner = Math.min(gauge.offsetWidth, height / 2);
    const open = (pages <= 7 ? 48 : hasNumbers ? 34 : 32 + 8 * figures) * scale; // as in the stylesheet
    row = { space, gap, open: openIn(space, gap, count, open), needs: (10 * figures + 8) * scale, current, count };
    rest = widest(current);
    clearTimeout(pause);
    chosen = undefined;
    hot = -1;
    paint();
    place((map = rest), isAtOnce);
    if (named) strip.style.width = `${space}px`;
    root.setAttribute("data-xpui-live", "");
    show(current, true);
  }

  /** Takes its place on another page. Nobody is told but a screen reader. */
  function go(to: number): void {
    if (signal.aborted) return;
    const before = { page, current };
    page = Number.isFinite(to) ? clamp(Math.floor(to), 1, pages) : page;
    current = bladeOf(page, pages, count);
    row = { ...row, current };
    rest = widest(current);
    off();
    if (rest.length > 0) show(current);
    if (page === before.page) return;
    flicker(before.current);
    if (said) said.textContent = named ? words[current]!.textContent : fill(options.said, page, pages);
  }

  /** After a short tap the blade is seen to stand for a moment, though the page has changed. */
  function stand(openFor: number): void {
    isLanding = true;
    hot = current;
    by = "thumb";
    paint();
    place(rest);
    landing = setTimeout(off, openFor);
  }

  /** The new page opens under the mouse and stays there, so that pressing again is pressing the same page. */
  function stay(): void {
    place((map = opened(current)));
    chosen = finger;
  }

  /**
   * A visitor chose a page: the page around the row hears of it, and may keep the browser from going there. A name that is
   * chosen again leads there again, as a link does. A number has nowhere to go.
   */
  function choose(to: number): void {
    const from = page;
    go(to);
    if (page === from && !named) return;
    const isFree = root.dispatchEvent(new CustomEvent("xpui-pagination-change", { bubbles: true, cancelable: true, detail: { page, pages } }));
    if (!isFree || signal.aborted) return;
    const link = blades[current]!;
    ours = true;
    // a real click: a router that listens for one takes it, and then nothing is left behind
    const isLeaving = link.dispatchEvent(new view.MouseEvent("click", { bubbles: true, cancelable: true, composed: true, view }));
    ours = false;
    if (isLeaving && link.href.split("#")[0] !== root.ownerDocument.URL.split("#")[0]) left ??= from;
  }

  /** So that the keys go on from here. */
  const focus = (i: number): void => blades[i]?.focus({ preventScroll: true });

  /** The page whose address this document has, if it is one of ours. */
  function addressed(): number | undefined {
    const here = root.ownerDocument.URL;
    const link = root.ownerDocument.createElement("a");
    const isIt = (its: number): boolean => {
      link.href = addressOf(its);
      return its >= 1 && its <= pages && link.href === here;
    };
    const its = named ? blades.findIndex((blade) => blade.href === here) + 1 : [...written.keys(), ...(here.match(/\d+/g) ?? []).map(Number)].find(isIt);
    return its || (here === arrived.at ? arrived.page : undefined);
  }

  /** Back and Forward change the address: the row goes along. A document that was kept as it was left shows its own page again. */
  view.addEventListener("popstate", () => {
    const its = addressed();
    if (its !== undefined) go(its);
  }, { signal });
  view.addEventListener("pageshow", ({ persisted }) => {
    if (persisted && left !== undefined) go(left);
    left = undefined;
  }, { signal });

  /** As many blades as these pages need, up to 24, and what the stylesheet works the row out from. */
  function fitTo(to: number): void {
    pages = Math.max(1, Math.floor(to));
    figures = Math.max(2, String(pages).length);
    if (named) return;
    const most = Math.min(pages, MOST);
    for (let i = count; i < most; i++) strip.append(strip.lastElementChild!.cloneNode(true));
    for (let i = count; i > most; i--) strip.lastElementChild!.remove();
    take();
    set.style.setProperty("--xpui-pagination-figures", String(figures));
    set.style.setProperty("--xpui-pagination-count", String(count));
    const few = fewOf(pages);
    if (few) strip.setAttribute("data-xpui-few", String(few));
    else strip.removeAttribute("data-xpui-few");
    field?.fit(fill(options.asks, page, pages), figures);
  }

  /** Another number of pages, as when a filter leaves fewer. You stay where you are if that page is still there. */
  function setPages(to: number): void {
    if (signal.aborted || named || !Number.isFinite(to)) return;
    const hadFocus = strip.matches(":focus-within");
    const before = count;
    touching = at = undefined;
    light.leave();
    glow.remove(); // it is on one of the blades, and would be copied or taken away with it
    fitTo(to);
    page = clamp(page, 1, pages);
    current = bladeOf(page, pages, count);
    shown = measured = "";
    const isSeen = rest.length > 0;
    // new ones come in from the end of the row
    for (let i = before; i < count; i++) moving.set({ [`x${i}`]: row.space, [`w${i}`]: 0, [`up${i}`]: 0 });
    by = "mouse";
    hot = -1;
    aim = page;
    paint();
    measure(!isSeen);
    if (hadFocus) focus(current);
  }

  /** Opens the blade of a page without going there. */
  function open(to: number, how: typeof by): void {
    if (hot < 0) readRise();
    by = how;
    clearTimeout(pause);
    chosen = undefined;
    aim = clamp(Math.floor(to), 1, pages);
    hot = bladeOf(aim, pages, count);
    along = 0.5;
    map = rest;
    finger = rest[hot]!.x + rest[hot]!.width / 2;
    paint();
    place(opened(hot));
    show(hot);
  }

  /** The same for the page around it. A visitor who is on the row comes first. */
  function point(to?: number): void {
    if (signal.aborted || rest.length === 0 || touching || isOver || by === "keys") return;
    if (to !== undefined && Number.isFinite(to)) return open(to, "mouse");
    off();
    show(current);
  }

  /** A short run of the accent from where you were to where you are. Nothing waits for it. */
  function flicker(from: number): void {
    for (const blade of blades) blade.removeAttribute("data-xpui-pass");
    if (motion.reduced) return;
    void strip.offsetWidth; // so that one that is still running starts again
    const way = Math.sign(current - from);
    for (let i = from + way, n = 0; i !== current && way !== 0; i += way) {
      blades[i]!.style.setProperty("--xpui-pagination-i", String(n++));
      blades[i]!.setAttribute("data-xpui-pass", "");
    }
  }
  strip.addEventListener("animationend", ({ target }) => (target as Element).removeAttribute("data-xpui-pass"), { signal });

  function pointAt(event: PointerEvent): void {
    if (hot < 0) readRise();
    const { x, width } = pointIn(strip, event);
    const before = finger;
    finger = clamp(isRtl() ? width - x : x, 0, row.space - 0.01);
    const isStill = chosen !== undefined && Math.abs(finger - chosen) < STILL;
    const found = isStill ? { blade: current, along } : under(finger, map, row.gap);
    if (touching && found.blade !== hot) blades[found.blade]!.prepend(glow);
    by = event.pointerType === "touch" ? "thumb" : "mouse";
    if (isStill) {
      hot = current;
      aim = page;
      return paint();
    }
    chosen = undefined;
    const wasOn = hot;
    ({ blade: hot, along } = found);
    const [from, to] = [firstOn(hot, pages, count), firstOn(hot + 1, pages, count)];
    // the blade you are on is wide: with one page to a blade it is that page, with more you can aim inside it
    aim = hot === current && pages === count ? page : Math.floor(from + (to - from) * along);
    paint();
    place(opened(hot));
    if (finger === before && wasOn === hot) return; // a press, or a browser that tells of a move that was none
    clearTimeout(pause);
    pause = setTimeout(() => (map = drawn), PAUSE);
  }

  /** The light comes up from the foot of the blade, so the number above it stays easy to read. */
  const below = ({ clientX, clientY }: Point): Point => ({ clientX, clientY: Math.max(clientY, strip.getBoundingClientRect().bottom) });

  strip.addEventListener("pointerdown", (event) => {
    handled = false;
    if (!event.isPrimary || event.button !== 0 || isModified(event) || rest.length === 0) return;
    touching = { id: event.pointerId, x: pointIn(set, event).x, scroll: set.scrollLeft, since: event.timeStamp };
    if (isLanding) off();
    away = false;
    hot = -1; // so that the light goes to the blade it finds
    pointAt(event);
    if (!swipes) strip.setPointerCapture(event.pointerId);
    at = below(event);
    light.hold(at);
  }, { signal });

  strip.addEventListener("pointermove", (event) => {
    if (!touching) {
      isOver = event.pointerType !== "touch";
      if (isOver && rest.length > 0) pointAt(event);
      return;
    }
    if (event.pointerId !== touching.id) return;
    if (event.buttons === 0) return letGo(false)(event); // it came up where nobody could say so
    if (swipes) {
      // sliding scrolls here, and only a tap picks. A finger is the browser's: it takes over with a pointercancel
      const moved = pointIn(set, event).x - touching.x;
      if (event.pointerType === "touch" || (!away && Math.abs(moved) < 5)) return;
      if (!away) takeBack();
      strip.setPointerCapture(event.pointerId);
      set.scrollLeft = touching.scroll - moved;
      return;
    }
    const { y, height: high } = pointIn(strip, event);
    if (y < -AWAY.above || y > high + AWAY.below) {
      if (!away) takeBack();
      return;
    }
    const isBack = away;
    away = false;
    pointAt(event);
    at = below(event);
    if (isBack) light.hold(at);
    else light.follow(at);
  }, { signal });

  function takeBack(): void {
    away = true;
    at = undefined;
    light.leave();
    off();
  }

  const letGo = (isDone: boolean) => (event: PointerEvent): void => {
    if (event.pointerId !== touching?.id) return;
    const byThumb = by === "thumb";
    const openFor = byThumb ? SEEN_MS - (event.timeStamp - touching.since) : 0;
    touching = undefined;
    at = undefined;
    handled = true;
    light.leave();
    if (!isDone || away) return off();
    choose(aim);
    if (signal.aborted) return;
    if (!byThumb) stay();
    else if (openFor > 0) stand(openFor);
    focus(current);
  };
  strip.addEventListener("pointerup", letGo(true), { signal });
  strip.addEventListener("pointercancel", letGo(false), { signal });
  strip.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "touch") return; // a finger leaves when it is lifted, and that has been answered
    isOver = false;
    // a press on a row that is swiped has no capture: leaving it takes it back
    if (touching && swipes && !away) takeBack();
    else if (!touching && by !== "keys") off();
    if (swipes && !strip.hasPointerCapture(event.pointerId)) touching = undefined;
  }, { signal });
  // a thumb that rests on the row is reading it, and the menu of a link would take the row away
  strip.addEventListener("contextmenu", (event) => touching && by === "thumb" && !swipes && event.preventDefault(), { signal });

  root.addEventListener("click", (event) => {
    const link = (event.target as Element).closest("a");
    if (ours || !link || event.button !== 0 || isModified(event)) return;
    event.preventDefault();
    const blade = blades.indexOf(link);
    if (link === back || link === on) {
      if (link.getAttribute("aria-disabled") !== "true") choose(link === back ? page - 1 : page + 1);
    } else if (blade >= 0) {
      const isAnswered = handled && event.detail > 0;
      handled = false;
      if (isAnswered) return;
      choose(pageOn(blade)); // Enter, or a screen reader
      focus(current);
    }
  }, { signal });

  strip.addEventListener("keydown", (event) => {
    if (isModified(event) || rest.length === 0) return;
    const from = hot >= 0 ? aim : page;
    const right = isRtl() ? -1 : 1;
    const { key, timeStamp } = event;
    let to = { ArrowRight: from + right, ArrowLeft: from - right, ArrowUp: from + 1, ArrowDown: from - 1, PageUp: from + 10, PageDown: from - 10, Home: 1, End: pages }[key];
    if (key === "Escape" && hot >= 0) {
      off();
      show(current);
      focus(current);
    } else if (!named && /^\d$/.test(key)) {
      const text = timeStamp - typed.time < TYPING ? typed.text + key : key;
      typed = { text: Number(text) > pages ? key : text, time: timeStamp };
      to = Number(typed.text) || undefined;
    }
    if (to === undefined) return;
    event.preventDefault();
    const wasOn = hot;
    open(to, "keys");
    // the focus moves, and the page is read out. On one and the same blade nothing would be
    if (wasOn === hot && said) said.textContent = fill(options.name, aim, pages);
    focus(hot);
  }, { signal });
  strip.addEventListener("focusout", ({ relatedTarget }) => {
    if (by === "keys" && !strip.contains(relatedTarget as Node | null)) off();
  }, { signal });

  const field = now && createField({
    words: now.parentElement!,
    text: now,
    name: "",
    figures,
    page: () => page,
    look: (to) => {
      if (rest.length === 0 || touching) return;
      if (to === undefined) off();
      else open(to, "keys");
    },
    go: (to, byThumb) => {
      choose(to);
      if (!byThumb) focus(current);
    },
  }, signal);

  fitTo(options.pages || linked);
  page = clamp(Math.floor(options.page) || (named ? marked + 1 : Number(words[marked]?.textContent) || marked + 1), 1, pages);
  current = bladeOf(page, pages, count);
  aim = page;
  const arrived = { at: root.ownerDocument.URL, page };
  set.append(gauge);
  const sizes = new ResizeObserver(() => measure());
  for (const part of named ? [set, gauge, ...words] : [strip, gauge]) sizes.observe(part);
  paint();
  measure();

  // what is left is the row as a page without a script has it, on the page you are on
  signal.addEventListener("abort", () => {
    sizes.disconnect();
    clearTimeout(landing);
    clearTimeout(pause);
    isLanding = false;
    gauge.remove();
    glow.remove();
    hot = -1;
    by = "mouse";
    paint();
    for (const name of ["data-xpui-live", "data-xpui-by", "data-xpui-swipes"]) root.removeAttribute(name);
    for (const link of [back, on, ...blades]) for (const name of ["style", "tabindex", "data-xpui-is", "data-xpui-pass"]) link?.removeAttribute(name);
    strip.style.removeProperty("width");
  });
  return {
    /** Shows another page, as after the browser's Back. It sends no event and follows no link: you are there already. */
    go,
    /** Opens the blade of a page without going there, as when something else on the page speaks of it. Nothing given: back to rest. */
    point,
    get page() {
      return page;
    },
    get pages() {
      return pages;
    },
    setPages,
  };
});
