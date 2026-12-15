import { announce, prepareAnnounce } from "../../behaviours/announce.ts";
import { putBack } from "../../behaviours/attributes.ts";
import { pointIn } from "../../behaviours/point.ts";
import { animateSpring, createMount, isByKey } from "../../core/runtime/index.ts";
import { springLimits } from "../../core/spring.ts";
import { springs } from "../../tokens/motion.ts";
import { mount as mountButton } from "../button/button.ts";
import { glideOf, itemAt, landingOf, nearestOf, pictureOf, restOf, rowOf, shareOf, type Picture, type Room, type Spot } from "./way.ts";

export const defaults = { small: 0.26 };
/** The row has come to rest on another item: `detail.index`, 0 for the first. */
export const CHANGE = "xpui-carousel-change";
/**
 * What destroy knew, for a mount of the same root that comes after: the picture the row was on, where the row stood once the
 * script's room was gone, and how many pictures there were. Kept beside the page, so nothing of it is left in the markup.
 */
const notes = new WeakMap<HTMLElement, { readonly picture: number; readonly at: number; readonly count: number }>();

/** Less than this is a press and no pull. */
const PULL_PX = 4;
/** The hand's speed is that of its last moments, and one that has stopped for so long has none. */
const RECENT_MS = 80;
/** A hand moves at most once a frame: moves that come closer together are measured as if a frame lay between them. */
const FRAME_MS = 16;
/** The browser scrolls by itself after a wheel or a finger. So long without a step, and that is over. */
const QUIET_MS = 90;
/** A row that a finger threw is taken over as it gets this slow, in pixels a second, and not only when it stands. */
const SLOW = 260;
/** One notch of a wheel goes on to the next item. */
const NOTCH = 0.12;
/** The words begin to change after this share of the way, and have changed so long before its end. */
const TURNS = 0.3;
const TYPED = "input, textarea, select, [contenteditable]";

export const mount = createMount(defaults, (context) => {
  const { root, options, motion, signal } = context;
  const part = (name: string): HTMLElement => root.querySelector<HTMLElement>(`.xpui-carousel__${name}`)!;
  const items = [...root.querySelectorAll<HTMLElement>(".xpui-carousel__item")];
  const view = root.ownerDocument.defaultView ?? window;
  // nothing in the row: the sentence that says so stands there, and there is nothing to do
  if (items.length === 0) return { go(_i: number, _how?: "at once"): void {}, at: (): number => -1 };

  const [room, scroller, strip, side, ring, words] = [part("room"), part("scroller"), part("row"), part("small"), part("ring"), part("words")];
  const last = items.length - 1;

  let row: Spot[] = rowOf(items.map(() => 1), 0);
  let heights: number[] = [];
  let names: number[] = [];
  let size: Room = { width: 0, scale: 0.2, cut: 3, snap: (value) => value };
  let turned = false; // written from the right: the row begins there
  let picture: Picture = pictureOf(row, 0, size);
  let drawn = -1;

  /** Where the row is going, or stands. */
  let target = 0;
  /** Where it last stood, and what the page was told. */
  let stood = 0;
  let glide: { stop(): { velocity: number } } | undefined;
  let speaks = false;
  let touching = false;
  let wheel = false;
  let quiet: ReturnType<typeof setTimeout> | undefined;
  let before = { at: 0, time: 0, speed: 0 };
  let hand: { readonly pointer: number; readonly x: number; readonly from: number; moved: boolean; steps: { at: number; time: number }[] } | undefined;
  let pulled = false;

  const position = (): number => Math.abs(scroller.scrollLeft);
  const restOfItem = (i: number): number => restOf(row, i);
  const within = (i: number): number => Math.min(last, Math.max(0, i));

  /** Each small one is a copy of the picture, made when it is first seen. */
  const copies: (HTMLElement | undefined)[] = items.map(() => undefined);
  function copyOf(i: number): HTMLElement {
    const made = copies[i];
    if (made) return made;
    const copy = items[i]!.querySelector(".xpui-carousel__work")!.cloneNode(true) as HTMLElement;
    copy.className = "xpui-carousel__one";
    for (const named of copy.querySelectorAll("[id]")) named.removeAttribute("id");
    copy.style.width = `${row[i]!.width}px`;
    copy.style.height = `${heights[i]}px`;
    side.append(copy);
    return (copies[i] = copy);
  }

  /** Each picture's link. Only the one in the middle is a stop of Tab, so Enter always opens the one that is seen. */
  const links = items.map((item) => item.querySelector<HTMLElement>(".xpui-carousel__link"));
  let placed = false;
  /** The picture that has the focus as the script comes, or -1. */
  const holding = items.findIndex((item) => item.contains(root.ownerDocument.activeElement));
  // the note is only worth something while the row is the same and still stands there: a page that scrolled it since has said
  // where it wants to be
  const note = notes.get(root);
  notes.delete(root);

  const captions = items.map((item) => {
    const name = item.querySelector(".xpui-carousel__caption")!.cloneNode(true) as HTMLElement;
    name.className = "xpui-carousel__name";
    return name;
  });

  function draw(): void {
    const at = position();
    if (at === drawn || size.width === 0) return;
    drawn = at;
    if (!glide) tellEnds(nearestOf(row, at));
    picture = pictureOf(row, at, size);
    const { from, to, small } = picture;
    const left = turned ? size.width - to : from;
    scroller.style.maskPosition = `${left}px 0`;
    scroller.style.maskSize = `${to - from}px 100%`;

    const seen = new Set<number>();
    for (const { i, x, from: begin, to: end } of small) {
      const copy = copyOf(i);
      const { width } = row[i]!;
      seen.add(i);
      copy.style.transform = `translateX(${turned ? -x : x}px) scale(${size.scale})`;
      copy.style.clipPath = begin === 0 && end === width ? "" : turned ? `inset(0 ${begin}px 0 ${width - end}px)` : `inset(0 ${width - end}px 0 ${begin}px)`;
      copy.style.visibility = "visible";
    }
    copies.forEach((copy, i) => copy && !seen.has(i) && (copy.style.visibility = ""));

    const { i, share } = shareOf(row, at);
    const next = Math.min(last, i + 1);
    ring.style.transform = `translateX(${left}px)`;
    ring.style.width = `${to - from}px`;
    ring.style.height = `${heights[i]! + (heights[next]! - heights[i]!) * share}px`;

    // one straight edge goes through the words, and behind it stand the new ones
    const half = Math.max(names[i]!, names[next]!) / 2;
    const turn = Math.min(1, Math.max(0, (share - TURNS) / (1 - 2 * TURNS)));
    const edge = (turned ? -1 : 1) * half * (1 - 2 * turn);
    captions.forEach((name, k) => {
      const shows = (k === i && turn < 1) || (k === next && turn > 0);
      name.style.visibility = shows ? "visible" : "";
      if (!shows) return;
      const cut = Math.min(names[k]!, Math.max(0, edge + names[k]! / 2));
      const isBefore = (k === i) !== turned; // what is left of the edge
      name.style.clipPath = turn === 0 || turn === 1 ? "" : isBefore ? `inset(0 ${names[k]! - cut}px 0 0)` : `inset(0 0 0 ${cut}px)`;
    });
  }

  /** Puts the row there. The browser keeps it inside its two ends. */
  function put(at: number): void {
    scroller.scrollLeft = turned ? -at : at;
    draw();
  }

  function measure(): void {
    const css = view.getComputedStyle(room);
    const width = parseFloat(css.width);
    if (!(width > 0)) return;
    turned = css.direction === "rtl";
    const widths = items.map((item) => parseFloat(view.getComputedStyle(item).width));
    heights = items.map((item) => parseFloat(view.getComputedStyle(item.querySelector(".xpui-carousel__work")!).height));
    names = captions.map((name) => name.offsetWidth);
    row = rowOf(widths, parseFloat(view.getComputedStyle(strip).columnGap) || 0);
    // the page may have scrolled the row before the script came: it stays on the picture that was in view, and the page hears nothing
    // at its end (also after destroy, which takes away the room after the last) it stays on the last one. A picture that has the
    // focus is where it stands
    if (!placed) {
      placed = true;
      const at = position();
      const noted = note && note.count === items.length && Math.abs(at - note.at) <= 1 ? note.picture : -1;
      const i = holding >= 0 ? holding : noted >= 0 ? noted : at > 0 && at >= scroller.scrollWidth - scroller.clientWidth - 1 ? last : nearestOf(row, at);
      if (i !== target) aim((stood = i));
    }
    const ratio = view.devicePixelRatio || 1;
    const { left } = room.getBoundingClientRect();
    size = {
      width, scale: Math.min(0.5, Math.max(0.05, options.small)), cut: 3,
      snap: (value) => Math.round((left + value) * ratio) / ratio - left,
    };
    strip.style.paddingInline = `${(width - widths[0]!) / 2}px ${(width - widths[last]!) / 2}px`;
    copies.forEach((copy, i) => copy && Object.assign(copy.style, { width: `${widths[i]}px`, height: `${heights[i]}px` }));
    stop();
    drawn = -1;
    put(restOfItem(target));
    if (!hand) arrive();
  }

  const [back, next] = (["back", "next"] as const).map((name) => {
    const button = part(name);
    const shows = mountButton(button);
    signal.addEventListener("abort", shows.destroy);
    button.addEventListener("click", () => step(name === "next" ? 1 : -1), { signal });
    return shows;
  }) as [ReturnType<typeof mountButton>, ReturnType<typeof mountButton>];

  let ends = "";
  /** At the first and the last one the buttons say that it doesn't go on. */
  function tellEnds(i: number): void {
    const now = `${i === 0} ${i === last}`;
    if (now === ends) return;
    ends = now;
    back.setResting(i === 0);
    next.setResting(i === last);
  }
  function aim(i: number): void {
    target = i;
    tellEnds(i);
    links.forEach((link, k) => link?.setAttribute("tabindex", k === i ? "0" : "-1"));
    // the focus was on a picture: it goes along to the new one, without scrolling anything. Its name is read then, so nothing is said besides
    const on = root.ownerDocument.activeElement;
    if (!on || !items.some((item) => item.contains(on)) || items[i]!.contains(on)) return;
    (links[i] ?? scroller).focus({ preventScroll: true });
    if (links[i]) speaks = false; // a plain picture has no link to be read: on the row it is said
  }

  /** While the row glides, the browser's own glide after a finger or a wheel is over: two that move it at once would end apart. */
  function holdStill(on: boolean): void {
    scroller.style.overflowX = on ? "hidden" : "";
  }

  function stop(): number {
    clearTimeout(quiet);
    const speed = glide?.stop().velocity ?? 0;
    glide = undefined;
    holdStill(false);
    return speed;
  }

  function arrive(): void {
    glide = undefined;
    holdStill(false);
    wheel = false;
    const said = speaks;
    speaks = false;
    if (stood === target) return;
    stood = target;
    root.dispatchEvent(new CustomEvent(CHANGE, { bubbles: true, detail: { index: stood } }));
    if (said) announce(root, items[stood]!.querySelector(".xpui-carousel__caption")!.textContent!.trim());
  }

  /** Off to that item, at the speed the row has, and never past it. */
  function glideTo(i: number, speed: number): void {
    stop();
    aim(i);
    const from = position();
    const to = restOfItem(i);
    if (motion.reduced || Math.abs(to - from) < 0.5) {
      put(to);
      return arrive();
    }
    const spring = glideOf(to - from, speed, { min: springs.sheet.stiffness, max: springLimits.stiffness.max });
    let written = from;
    holdStill(true);
    glide = animateSpring({ stiffness: spring.stiffness, zeta: 1 }, {
      from, to, velocity: spring.speed, px: 1, signal,
      onFrame(value) {
        // a wheel or a finger has it now
        if (Math.abs(position() - written) > 2) {
          glide?.stop();
          glide = undefined;
          holdStill(false);
          return settleSoon();
        }
        put(value);
        written = position();
      },
      onRest: arrive,
    });
  }

  function step(by: number): void {
    const i = within(target + by);
    if (i === target) return;
    speaks = true;
    glideTo(i, glideSpeed());
  }
  /** The speed it has on its way, which the next way begins with. */
  function glideSpeed(): number {
    const speed = glide?.stop().velocity ?? 0;
    glide = undefined;
    holdStill(false);
    return speed;
  }

  // what the browser scrolls by itself: a finger, a wheel that goes sideways, whatever brings a thing inside into view
  function settleSoon(): void {
    clearTimeout(quiet);
    quiet = setTimeout(() => !touching && !hand && land(0), QUIET_MS);
  }
  function land(speed: number): void {
    glideTo(landingOf(row, position(), speed, restOfItem(stood), wheel ? NOTCH : undefined), speed);
  }
  scroller.addEventListener("scroll", () => {
    draw();
    const at = position();
    if (hand || glide || Math.abs(at - restOfItem(target)) < 1) return;
    const time = performance.now();
    const passed = time - before.time;
    const speed = passed > 0 && passed < RECENT_MS ? ((at - before.at) / passed) * 1000 : before.speed;
    const isSlowing = Math.abs(speed) < Math.abs(before.speed);
    before = { at, time, speed };
    if (!touching && !wheel && isSlowing && Math.abs(speed) < SLOW && passed < RECENT_MS) return land(speed);
    settleSoon();
  }, { signal, passive: true });
  scroller.addEventListener("wheel", ({ deltaX, deltaY, shiftKey }) => {
    if (Math.abs(deltaX) <= Math.abs(deltaY) && !shiftKey) return;
    stop();
    wheel = true;
    settleSoon();
  }, { signal, passive: true });
  scroller.addEventListener("touchstart", () => {
    touching = true;
    stop();
    before = { at: position(), time: performance.now(), speed: 0 };
  }, { signal, passive: true });
  for (const end of ["touchend", "touchcancel"] as const) {
    root.ownerDocument.addEventListener(end, ({ touches }) => {
      if (!touching || touches.length > 0) return;
      touching = false;
      settleSoon();
    }, { signal, passive: true });
  }

  // the mouse, or a pen: the row goes exactly where the hand goes
  scroller.addEventListener("pointerdown", (event) => {
    pulled = false;
    if (event.pointerType === "touch" || event.button !== 0 || !event.isPrimary) return;
    stop();
    hand = { pointer: event.pointerId, x: pointIn(room, event).x, from: position(), moved: false, steps: [] };
  }, { signal });
  root.ownerDocument.addEventListener("pointermove", (event) => {
    if (!hand || event.pointerId !== hand.pointer) return void (event.pointerType === "touch" || point(event));
    if (!(event.buttons & 1)) return letGo();
    const way = (pointIn(room, event).x - hand.x) * (turned ? 1 : -1);
    if (!hand.moved && Math.abs(way) > PULL_PX) {
      hand.moved = pulled = true;
      scroller.setPointerCapture(event.pointerId);
      root.setAttribute("data-xpui-held", "");
    }
    const at = hand.from + way;
    const time = event.timeStamp;
    hand.steps = [...hand.steps.filter((one) => time - one.time < RECENT_MS), { at, time }];
    put(at);
  }, { signal });
  function letGo(time?: number): void {
    if (!hand) return;
    const { steps, moved } = hand;
    hand = undefined;
    root.removeAttribute("data-xpui-held");
    const [first, end] = [steps[0], steps.at(-1)];
    const isFresh = first && end && time !== undefined && time - end.time < RECENT_MS && first !== end;
    if (moved || Math.abs(position() - restOfItem(target)) >= 0.5) land(isFresh ? ((end.at - first.at) / Math.max(FRAME_MS, end.time - first.time)) * 1000 : 0);
  }
  for (const end of ["pointerup", "pointercancel"] as const) {
    root.ownerDocument.addEventListener(end, (event) => {
      if (event.pointerId === hand?.pointer) letGo(end === "pointerup" ? event.timeStamp : undefined);
    }, { signal, capture: true });
  }
  scroller.addEventListener("dragstart", (event) => event.preventDefault(), { signal });

  /** The small one under the pointer, if there is one. */
  function smallAt(event: { clientX: number; clientY: number }): number {
    const { x } = pointIn(room, event);
    const across = turned ? size.width - x : x;
    if (across >= picture.from && across <= picture.to) return -1;
    const i = itemAt(row, across, picture, size);
    return i === target ? -1 : i;
  }
  let near = -1;
  function point(event?: PointerEvent): void {
    const i = event && event.composedPath().includes(scroller) ? smallAt(event) : -1;
    if (i === near) return;
    if (near >= 0) copies[near]?.removeAttribute("data-xpui-near");
    near = i;
    if (near >= 0) copies[near]?.setAttribute("data-xpui-near", "");
    scroller.toggleAttribute("data-xpui-near", near >= 0);
  }
  // beside the opening the row itself lies unseen: there the press belongs to the small ones
  scroller.addEventListener("click", (event) => {
    if (event.detail === 0) return; // from the keyboard, on a link
    const i = pulled ? -1 : smallAt(event);
    if (!pulled && i < 0) return;
    pulled = false;
    event.preventDefault();
    event.stopPropagation();
    if (i >= 0) glideTo(i, glideSpeed());
  }, { signal, capture: true });

  scroller.addEventListener("keydown", (event) => {
    const { key, ctrlKey, metaKey, altKey } = event;
    if (event.defaultPrevented || ctrlKey || metaKey || altKey || (event.target as Element).matches(TYPED)) return;
    const onward = turned ? "ArrowLeft" : "ArrowRight";
    const backward = turned ? "ArrowRight" : "ArrowLeft";
    const to = key === onward ? target + 1 : key === backward ? target - 1 : key === "Home" ? 0 : key === "End" ? last : undefined;
    if (to === undefined) return;
    event.preventDefault();
    // a key that is held down goes on only as fast as one can see it go
    if (event.repeat && Math.abs(nearestOf(row, position()) - target) > 1) return;
    step(within(to) - target);
  }, { signal });
  // the focus has come to a link in the row, so that one belongs in the middle
  scroller.addEventListener("focusin", ({ target: on }) => {
    const i = items.findIndex((item) => item.contains(on as Node));
    if (i >= 0 && i !== target && isByKey(on as HTMLElement)) glideTo(i, 0);
  }, { signal });

  putBack(signal, [[root, "data-xpui-ready"], [root, "data-xpui-held"], [scroller, "data-xpui-near"], ...links.map((link) => [link, "tabindex"] as const)]);
  prepareAnnounce(context);
  words.append(...captions);
  root.setAttribute("data-xpui-ready", "");
  aim((stood = Math.max(0, holding)));
  measure();
  const sizes = new view.ResizeObserver(measure);
  for (const box of [room, words, ...items]) sizes.observe(box);

  signal.addEventListener("abort", () => {
    clearTimeout(quiet);
    sizes.disconnect();
    side.replaceChildren();
    words.replaceChildren();
    strip.style.removeProperty("padding-inline");
    for (const element of [scroller, strip, ring]) element.removeAttribute("style");
    // without its room the row may not reach the picture it was on: a mount that comes after takes it from here
    notes.set(root, { picture: target, at: position(), count: items.length });
  });

  return {
    /** Brings that item into the middle, 0 for the first. */
    go(i: number, how?: "at once"): void {
      if (signal.aborted || !Number.isFinite(i)) return;
      const to = within(Math.round(i));
      if (how !== "at once") return glideTo(to, glideSpeed());
      stop();
      aim(to);
      put(restOfItem(to));
      arrive();
    },
    /** Which one stands in the middle, 0 for the first. */
    at: (): number => stood,
  };
});
