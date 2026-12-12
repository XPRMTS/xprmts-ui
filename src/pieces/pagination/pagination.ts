import { createLight } from "../../behaviours/light.ts";
import { createSprings } from "../../behaviours/springs.ts";
import type { Point } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs, times } from "../../tokens/motion.ts";
import { airFor, atRest, bladeOf, clamp, firstOn, line, openedAt, openIn, under, type Blade, type Row } from "./blades.ts";

export interface PaginationOptions {
  /** The page it starts on. In a row of names: which one, from 1. */
  page: number;
  /** How many there are. A row of names counts its own. */
  pages: number;
  /** "names": the blades have words on them, and their own addresses. */
  says: string;
  /** How far the blade under a mouse stands up, in pixels. Under a thumb it stands higher, to be read above it. */
  rise: number;
  /** The address of a page, with {page} where its number goes. */
  href: string;
  /** Opens the address of the page you choose. Off, it only sends the event, and loading the page is yours to do. */
  follow: boolean;
  /** The name of a blade, and what is said once you are there. */
  name: string;
  said: string;
}

export const defaults: PaginationOptions = {
  page: 7,
  pages: 24,
  says: "numbers",
  rise: 8,
  href: "?page={page}",
  follow: false,
  name: "Page {page}",
  said: "Page {page} of {pages}",
};

/** `{page}` in a pattern becomes the number. */
export const fill = (pattern: string, page: number, pages: number): string =>
  pattern.replaceAll("{page}", String(page)).replaceAll("{pages}", String(pages));

/** Sliding this far above or below the row takes it back. */
const AWAY = { above: 110, below: 90 };
/** Figures typed within this time of each other are one number. */
const TYPING = 900;
/** A tap by thumb, however short, is seen to open its blade: it stays open this long from the touch. The page has changed by then. */
const SEEN = times.micro;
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
  const [now, said, back, on] = [".xpui-pagination__now", ".xpui-pagination__said", '[rel="prev"]', '[rel="next"]'].map((part) => root.querySelector<HTMLElement>(part));
  const blades = [...strip.querySelectorAll<HTMLAnchorElement>("a")];
  const words = blades.map((blade) => blade.querySelector<HTMLElement>("span")!);
  const named = options.says === "names";
  const count = blades.length;
  const pages = named ? count : Math.max(count, Math.floor(options.pages));
  const figures = Math.max(2, String(pages).length);
  const make = (name: string): HTMLElement => {
    const element = root.ownerDocument.createElement("span");
    element.className = `xpui-pagination__${name}`;
    element.ariaHidden = "true";
    return element;
  };
  // as wide as the outside corner and as high as the open blade is wide: changed tokens change its size, and that is heard
  const gauge = make("gauge");
  const glow = make("glow");
  const light = createLight([{ layer: glow, on: "accent" }], signal);

  let page = clamp(Math.floor(options.page) || 1, 1, pages);
  let current = bladeOf(page, pages, count);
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
  let ours = false; // a click of our own, for the browser to follow
  let isLanding = false; // a short tap: the page is chosen, and its blade is still open
  let landing: ReturnType<typeof setTimeout> | undefined;
  let typed = { text: "", time: -TYPING };

  let row: Row = { space: 0, gap: 0, open: 0, needs: 0, current, count };
  let rest: Blade[] = [];
  let names: number[] = [];
  let corner = 0;
  let height = 0;
  let scale = 1;
  let swipes = false;

  const isRtl = (): boolean => strip.matches(":dir(rtl)");
  const pageOn = (i: number): number => (i === hot ? aim : i === current ? page : firstOn(i, pages, count));

  const start: Record<string, number> = {};
  for (const i of blades.keys()) Object.assign(start, { [`x${i}`]: 0, [`w${i}`]: 0, [`up${i}`]: 0 });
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

  /** Sends every blade to where it belongs now. */
  function place(isAtOnce = false): void {
    const isOpen = hot >= 0 && hot !== current;
    const width = (by === "thumb" ? 14 * figures + 6 : 12 * figures + 4) * scale;
    // a blade with a number on it can be wide enough as it is
    const blade = !isOpen ? rest : named ? widest(hot) : rest[hot]!.width >= width ? rest : openedAt(row, hot, finger, along, width);
    const rise = by === "keys" ? 0 : by === "thumb" && !named ? 34 : options.rise * scale; // 34px is the room kept above it
    const to: Record<string, number> = {};
    blade.forEach(({ x, width }, i) => {
      const lean = i === hot && by === "thumb" ? 1 : !isOpen || i === current ? 0 : (LEAN[Math.abs(i - hot)] ?? 0);
      Object.assign(to, { [`x${i}`]: x, [`w${i}`]: width, [`up${i}`]: rise * lean });
    });
    if (isAtOnce) moving.set(to);
    else moving.to(to, springs.track);
  }

  function step(link: HTMLElement | null, to: number): void {
    if (!link) return;
    const isEnd = to < 1 || to > pages;
    link.setAttribute("aria-disabled", String(isEnd));
    // without its address it would lose the focus, and the keys would start again from the top of the page
    link.setAttribute("tabindex", "0");
    if (isEnd) link.removeAttribute("href");
    else link.setAttribute("href", fill(options.href, to, pages));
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
      blade.setAttribute("href", fill(options.href, its, pages));
      blade.setAttribute("aria-label", fill(options.name, its, pages));
    });
    if (now) now.textContent = String(page);
    step(back!, page - 1);
    step(on!, page + 1);
  }

  /** Nothing is pointed at: back to rest. */
  function off(): void {
    clearTimeout(landing);
    isLanding = false;
    hot = -1;
    aim = page;
    by = "mouse";
    paint();
    place();
  }

  /** In a row that is swiped, brings a blade into view, with something of its neighbours. */
  function show(i: number, isAtOnce = motion.reduced): void {
    const { x, width } = rest[i]!;
    const [from, room] = [Math.abs(set.scrollLeft), set.clientWidth];
    if (!swipes || (x - 2 * WIDER >= from && x + width + 2 * WIDER <= from + room)) return;
    set.scrollTo({ left: (x + (width - room) / 2) * (isRtl() ? -1 : 1), behavior: isAtOnce ? "instant" : "smooth" });
  }

  function measure(): void {
    const styled = (element: HTMLElement): CSSStyleDeclaration => root.ownerDocument.defaultView!.getComputedStyle(element);
    const widthOf = (element: HTMLElement): number => parseFloat(styled(element).width); // to the fraction of a pixel
    const gap = parseFloat(styled(strip).columnGap) || 0;
    const open = gauge.offsetHeight;
    let space = widthOf(strip);
    if (named) {
      names = words.map(widthOf);
      const all = (): number => names.reduce((sum, width) => sum + width + gap, WIDER - gap);
      swipes = all() > set.clientWidth;
      const air = swipes ? airFor(names.map((width, i) => (i === current ? width + WIDER : width)), gap, set.clientWidth) : 0;
      names = names.map((width) => width + air);
      space = all();
      root.toggleAttribute("data-xpui-swipes", swipes);
    }
    if (!(space > 0) || strip.offsetHeight === 0) return; // not on show yet: its size is heard when it is
    const is = [space, strip.offsetHeight, gauge.offsetWidth, open, gap, ...names].join();
    if (is === measured) return;
    measured = is;
    height = strip.offsetHeight;
    corner = Math.min(gauge.offsetWidth, height / 2);
    scale = named ? 1 : open / (32 + 8 * figures);
    row = { space, gap, open: openIn(space, gap, count, open), needs: (10 * figures + 8) * scale, current, count };
    rest = widest(current);
    hot = -1;
    paint();
    place(true);
    if (named) strip.style.width = `${space}px`;
    root.setAttribute("data-xpui-live", "");
    show(current, true);
  }
  let measured = "";

  function go(to: number, openFor = 0): void {
    if (signal.aborted) return;
    const before = { page, current };
    page = Number.isFinite(to) ? clamp(Math.floor(to), 1, pages) : page;
    current = bladeOf(page, pages, count);
    row = { ...row, current };
    rest = widest(current);
    if (openFor > 0) {
      isLanding = true;
      paint();
      place();
      landing = setTimeout(off, openFor);
    } else off();
    if (rest.length > 0) show(current);
    if (page === before.page) return;
    flicker(before.current);
    if (said) said.textContent = fill(options.said, page, pages);
    const isFree = root.dispatchEvent(new CustomEvent("xpui-pagination-change", { bubbles: true, cancelable: true, detail: { page, pages } }));
    if (!options.follow || !isFree) return;
    ours = true;
    blades[current]!.click();
    ours = false;
  }

  /** Opens the blade of a page without going there. */
  function open(to: number, how: typeof by): void {
    by = how;
    aim = clamp(Math.floor(to), 1, pages);
    hot = bladeOf(aim, pages, count);
    along = 0.5;
    finger = rest[hot]!.x + rest[hot]!.width / 2;
    paint();
    place();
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
    const box = strip.getBoundingClientRect();
    finger = clamp(isRtl() ? box.right - event.clientX : event.clientX - box.left, 0, row.space - 0.01);
    const found = under(finger, rest, row.gap);
    const [from, to] = [firstOn(found.blade, pages, count), firstOn(found.blade + 1, pages, count)];
    if (found.blade !== hot && touching) blades[found.blade]!.prepend(glow);
    ({ blade: hot, along } = found);
    // the blade you are on is wide: with one page to a blade it is that page, with more you can aim inside it
    aim = hot === current && pages === count ? page : Math.floor(from + (to - from) * along);
    by = event.pointerType === "touch" ? "thumb" : "mouse";
    paint();
    place();
  }

  /** The light comes up from the foot of the blade, so the number above it stays easy to read. */
  const below = ({ clientX, clientY }: Point): Point => ({ clientX, clientY: Math.max(clientY, strip.getBoundingClientRect().bottom) });

  strip.addEventListener("pointerdown", (event) => {
    handled = false;
    if (!event.isPrimary || event.button !== 0 || isModified(event) || rest.length === 0) return;
    touching = { id: event.pointerId, x: event.clientX, scroll: set.scrollLeft, since: event.timeStamp };
    clearTimeout(landing);
    isLanding = false;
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
    if (swipes) {
      // sliding scrolls here, and only a tap picks. A finger is the browser's: it takes over with a pointercancel
      const moved = event.clientX - touching.x;
      if (event.pointerType === "touch" || (!away && Math.abs(moved) < 5)) return;
      if (!away) takeBack();
      strip.setPointerCapture(event.pointerId);
      set.scrollLeft = touching.scroll - moved;
      return;
    }
    const box = strip.getBoundingClientRect();
    if (event.clientY < box.top - AWAY.above || event.clientY > box.bottom + AWAY.below) {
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
    const openFor = by === "thumb" ? SEEN - (event.timeStamp - touching.since) : 0;
    touching = undefined;
    at = undefined;
    handled = true;
    light.leave();
    if (isDone && !away) go(aim, openFor);
    else off();
  };
  strip.addEventListener("pointerup", letGo(true), { signal });
  strip.addEventListener("pointercancel", letGo(false), { signal });
  strip.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "touch") return; // a finger leaves when it is lifted, and that has been answered
    isOver = false;
    // a press on a row that is swiped has no capture: leaving it takes it back
    if (touching && swipes && !away) takeBack();
    else if (!touching && by !== "keys" && hot >= 0) off();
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
      if (link.getAttribute("aria-disabled") !== "true") go(link === back ? page - 1 : page + 1);
    } else if (blade >= 0 && !(handled && event.detail > 0)) {
      go(pageOn(blade)); // Enter, or a screen reader
      blades[current]!.focus({ preventScroll: true });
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
      blades[current]!.focus({ preventScroll: true });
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
    blades[hot]!.focus({ preventScroll: true });
  }, { signal });
  strip.addEventListener("focusout", ({ relatedTarget }) => {
    if (by === "keys" && !strip.contains(relatedTarget as Node | null)) off();
  }, { signal });

  gauge.style.setProperty("--xpui-pagination-figures", String(figures));
  set.append(gauge);
  const sizes = new ResizeObserver(measure);
  for (const part of named ? [set, gauge, ...words] : [strip, gauge]) sizes.observe(part);
  paint();
  measure();

  // what is left is the row as a page without a script has it, on the page you are on
  signal.addEventListener("abort", () => {
    sizes.disconnect();
    clearTimeout(landing);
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
    /** Goes to a page, and says so. */
    go: (to: number) => go(to),
    /** Opens the blade of a page without going there, as when something else on the page speaks of it. Nothing given: back to rest. */
    point,
    get page() {
      return page;
    },
    pages,
  };
});
