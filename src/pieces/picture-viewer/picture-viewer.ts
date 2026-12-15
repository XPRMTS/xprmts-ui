import { putBack } from "../../behaviours/attributes.ts";
import { pointIn } from "../../behaviours/point.ts";
import { watchSeen } from "../../behaviours/seen.ts";
import { onTouch, type Point } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { createModal } from "../dialog/modal.ts";
import { createMoves } from "./moves.ts";
import { clamp, edges, fitted, heldAs, heldAt, heldBox, isIn, limited, onWay, spotIn, type Box, type Held, type Spot } from "./way.ts";

export const defaults = { closer: 2.5 };
/** On the root, as it opens, goes on to another picture, and closes: `detail` is `{ open, at }`. */
export const SHOW = "xpui-picture-viewer-show";

/** A hand that has gone this far means it. Less is a press. */
const SLOP = 4;
/** How far ahead of the hand its speed counts. */
const AHEAD_S = 0.15;
/** Pulled this far, or thrown as far, it goes home. */
const PULLED = 110;
/** Two fingers can go closer than one press. */
const CLOSEST = 8;
/** The second press of a double click lands on the open picture, and was not meant for it. */
const DOUBLE_MS = 400;
/** One press of an arrow key moves a magnified picture by this much. */
const NUDGE = 90;

interface Out {
  /** What on the page cuts off what is in it: the picture is as cut as its place when it leaves and when it is back. */
  readonly cuts: readonly Element[];
}
interface Hand {
  readonly from: Spot;
  readonly since: Held;
  readonly row: number;
  readonly spot: Spot;
  mode: "none" | "pull" | "swipe" | "pan" | "pinch";
  trail: { readonly at: Spot; readonly time: number }[];
  /** With two fingers: how far they were apart. */
  apart: number;
}

export const mount = createMount(defaults, (context) => {
  const { root, options, signal } = context;
  const find = <E extends HTMLElement>(name: string): E => root.querySelector<E>(`.xpui-picture-viewer__${name}`)!;
  const all = (name: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(`.xpui-picture-viewer__${name}`)];
  const places = all("place");
  const pictures = all("picture");
  const panel = find<HTMLDialogElement>("window");
  const [above, below, stage, foot, sign, said] = [find("above"), find("below"), find("stage"), find("foot"), find("sign"), find("said")];
  const words = [all("title"), all("count")];
  const [previous, next] = [find("previous"), find("next")] as [HTMLElement | null, HTMLElement | null];
  const view = root.ownerDocument.defaultView!;

  const out = new Map<number, Out>(); // the pictures that are not in their place
  let isOpen = false;
  let at = 0; // the one that is open, or was last
  let wanted: number | undefined; // asked for while the page was still shutting
  let since = -Infinity;
  let hand: Hand | undefined;
  const fingers = new Map<number, Spot>();
  let dragged = false;
  let isRtl = false;

  const move = createMoves(context, frame);
  const modal = createModal({ root, opener: root, panel, signal }, {
    isOpen: () => isOpen,
    close: () => close(),
    opened: () => show(at), // the browser has opened it, by a call of the page
    outside: false,
    events: [],
  });

  const snap = (value: number): number => {
    const ratio = view.devicePixelRatio || 1;
    return Math.round(value * ratio) / ratio;
  };
  const has = (i: number): boolean => Number.isInteger(i) && i >= 0 && i < places.length;

  /** The window, and what the large picture has of it: all but the foot, with the same room left, right and above. */
  function roomNow(): { readonly width: number; readonly height: number; readonly foot: number; readonly large: Box } {
    const [width, height, low] = [panel.clientWidth, panel.clientHeight, foot.offsetHeight];
    const edge = parseFloat(view.getComputedStyle(foot).paddingInlineStart) || 0;
    return { width, height, foot: height - low, large: { left: edge, top: edge, width: Math.max(1, width - 2 * edge), height: Math.max(1, height - low - edge) } };
  }
  let room = { width: 0, height: 0, foot: 0, large: { left: 0, top: 0, width: 1, height: 1 } };

  const largeOf = (i: number): Box => {
    const { width, height } = homeOf(i).own;
    return fitted(width / height, room.large, snap);
  };

  /**
   * Where the picture belongs at this moment, in the window's own pixels: the page can have scrolled or changed its size, and can
   * be drawn smaller than it is. `own` is the size that it has there before that.
   */
  function homeOf(i: number): { readonly box: Box; readonly own: { readonly width: number; readonly height: number } } {
    const place = places[i]!;
    const seen = place.getBoundingClientRect();
    const asked = view.getComputedStyle(place);
    const [width, height] = [parseFloat(asked.width) || place.offsetWidth, parseFloat(asked.height) || place.offsetHeight];
    if (seen.width === 0 || !(width > 0) || !(height > 0)) {
      // its place is gone or hidden. It goes out below
      const shape = pictures[i]!.querySelector("img");
      const ratio = (shape?.width || 1) / (shape?.height || 1);
      return { box: { left: room.width / 2 - 50 * ratio, top: room.height + 20, width: 100 * ratio, height: 100 }, own: { width: 100 * ratio, height: 100 } };
    }
    const from = pointIn(panel, { clientX: seen.left, clientY: seen.top });
    const to = pointIn(panel, { clientX: seen.right, clientY: seen.bottom });
    const isPlain = Math.abs(to.x - from.x - width) < 0.1;
    // the browser puts an image onto whole pixels of the screen, unless something around it is scaled. Its own size stays as it
    // is laid out: rounded, a square of 146.8 would be 147 by 146, and large it would not be a square
    const on = isPlain ? snap : (value: number): number => value;
    const box = { left: on(from.x), top: on(from.y), width: on(to.x) - on(from.x), height: on(to.y) - on(from.y) };
    return { box, own: { width, height } };
  }

  const heldOf = (i: number): Held => ({ x: move.at(`x${i}`), y: move.at(`y${i}`), times: move.at(`times${i}`) });
  const holds = (i: number, { x, y, times }: Held): Record<string, number> => ({ [`x${i}`]: x, [`y${i}`]: y, [`times${i}`]: times });
  const step = (): number => room.width + Math.max(24, room.width * 0.05);

  function boxOf(i: number, home: Box, large: Box): Box {
    const there = heldBox(large, heldOf(i));
    const row = move.at(`row${i}`) * step() * (isRtl ? -1 : 1);
    const open = move.at(`open${i}`);
    const box = onWay(home, { ...there, left: there.left + row }, open);
    return { ...box, top: box.top + move.at(`lift${i}`) * (1 - open) };
  }

  /** How much of the place is cut off by what is around it, as shares of it: above, right, below, left. */
  function cutOf(i: number): readonly number[] {
    const { left, top, right, bottom, width, height } = places[i]!.getBoundingClientRect();
    const cut = [0, 0, 0, 0];
    if (width === 0 || height === 0) return cut;
    for (const around of out.get(i)?.cuts ?? []) {
      const box = around.getBoundingClientRect();
      [(box.top - top) / height, (right - box.right) / width, (bottom - box.bottom) / height, (box.left - left) / width].forEach((share, k) => (cut[k] = clamp(cut[k]!, share, 1)));
    }
    return cut;
  }

  function drawPicture(i: number): void {
    const picture = pictures[i]!;
    const { box: home, own } = homeOf(i);
    const large = fitted(own.width / own.height, room.large, snap);
    const open = move.at(`open${i}`);
    const box = boxOf(i, home, large);
    const [across, down] = [box.width / own.width, box.height / own.height];
    Object.assign(picture.style, {
      width: `${own.width}px`,
      height: `${own.height}px`,
      transform: `translate(${box.left}px, ${box.top}px) scale(${across}, ${down})`,
    });
    picture.style.setProperty("--xpui-picture-viewer-round", String(home.width / own.width / across));
    // magnified, it ends where the words begin
    const least = room.foot + (1 - open) * (Math.max(room.height, home.top + home.height) - room.foot);
    const over = move.at(`times${i}`) > 1 ? Math.max(0, (box.top + box.height - least) / box.height) : 0;
    const cut = cutOf(i).map((share, k) => Math.max(share * (1 - open), k === 2 ? over : 0));
    picture.style.clipPath = cut.some((share) => share > 0) ? `inset(${cut.map((share) => `${share * 100}%`).join(" ")})` : "";
  }

  function draw(): void {
    if (!modal.where) return;
    room = roomNow();
    for (const i of out.keys()) drawPicture(i);

    const { height } = room;
    const { box } = homeOf(at);
    const shut = move.at("shut");
    const edge = edges(box.top + box.height / 2 + move.at("middle"), height, shut, snap);
    above.style.transform = `translateY(${edge.above - height}px)`;
    below.style.transform = `translateY(${edge.below}px)`;
    foot.style.clipPath = edge.below > room.foot ? `inset(${edge.below - room.foot}px 0 0 0)` : "";

    // the words change behind one straight edge, as far as the pictures have gone
    const now = clamp(0, move.at("word"), places.length - 1);
    const first = Math.floor(now);
    const gone = (now - first) * 100;
    for (const kind of words) {
      kind.forEach((word, i) => {
        word.style.visibility = i === first || (i === first + 1 && gone > 0) ? "visible" : "hidden";
        const [start, end] = i === first ? [0, gone] : [100 - gone, 0];
        word.style.clipPath = start || end ? `inset(0 ${isRtl ? start : end}% 0 ${isRtl ? end : start}%)` : "";
      });
    }
    // the place that it goes back to, small: it has the picture's shape
    const shapes = [first, Math.min(first + 1, places.length - 1)].map((i) => {
      const { own } = homeOf(i);
      return [Math.min(1, own.width / own.height), Math.min(1, own.height / own.width)] as const;
    });
    const [wide, tall] = [0, 1].map((k) => shapes[0]![k]! + (shapes[1]![k]! - shapes[0]![k]!) * (gone / 100));
    sign.style.clipPath = `inset(${50 - tall! * 50}% ${50 - wide! * 50}%)`;
  }

  /** After a drawing: what has arrived goes back where it belongs. */
  function settle(): void {
    for (const i of [...out.keys()]) {
      const isHome = move.at(`open${i}`) === 0 && !move.moves(`open${i}`);
      const isPast = isOpen && i !== at && !hand && move.at("shut") === 1 && !move.moves(`row${i}`);
      if (isHome || isPast) bringBack(i);
    }
    if (isOpen && wanted !== undefined && move.at("shut") > 0.995) {
      const to = wanted;
      wanted = undefined;
      go(to);
    }
    if (!isOpen && out.size === 0 && move.at("shut") === 0) end();
  }
  function frame(): void {
    if (isAdrift()) return gone();
    draw();
    settle();
  }

  function take(i: number, values: Record<string, number>): void {
    const [place, picture] = [places[i]!, pictures[i]!];
    const lift = picture.getBoundingClientRect().top - place.getBoundingClientRect().top;
    const cuts: Element[] = [];
    for (let around = place.parentElement; around && around !== root.ownerDocument.body; around = around.parentElement) {
      if (view.getComputedStyle(around).overflow !== "visible") cuts.push(around);
    }
    place.removeAttribute("data-xpui-near");
    place.setAttribute("data-xpui-away", "");
    out.set(i, { cuts });
    move.set({ ...holds(i, { x: 0, y: 0, times: 1 }), [`open${i}`]: 0, [`row${i}`]: 0, [`lift${i}`]: lift, ...values });
    raise(i);
  }
  /** It lies over everything on the page, and nothing around its place can cut it off. It is still where it was in the page. */
  function raise(i: number): void {
    const picture = pictures[i]!;
    if (!picture.isConnected) return; // the page has taken it away, and nothing of it is to be seen
    if (picture.matches(":popover-open")) picture.hidePopover();
    picture.popover = "manual";
    picture.showPopover();
  }
  function bringBack(i: number): void {
    out.delete(i);
    const picture = pictures[i]!;
    if (picture.matches(":popover-open")) picture.hidePopover();
    picture.removeAttribute("popover");
    picture.removeAttribute("style");
    places[i]!.removeAttribute("data-xpui-away");
  }

  /** How far a value that counts in pixels of the way has to go before nobody sees the rest. */
  const way = (): number => Math.max(room.width, room.height, 1);

  function name(): void {
    const place = places[at]!;
    stage.setAttribute("aria-label", place.getAttribute("aria-label") ?? "");
    words[0]!.forEach((title, i) => title.toggleAttribute("aria-hidden", i !== at));
    for (const title of words[0]!) if (title.hasAttribute("aria-hidden")) title.setAttribute("aria-hidden", "true");
    words[1]!.forEach((count, i) => (i === at ? count.removeAttribute("aria-hidden") : count.setAttribute("aria-hidden", "true")));
    previous?.setAttribute("aria-disabled", String(at === 0));
    next?.setAttribute("aria-disabled", String(at === places.length - 1));
    near();
  }
  /** Whether the open picture is magnified, or is about to be. */
  let isClose = false;
  function near(value = false): void {
    isClose = value;
    stage.setAttribute("aria-pressed", String(value));
  }
  const tell = (): void => void root.dispatchEvent(new CustomEvent(SHOW, { bubbles: true, detail: { open: isOpen, at } }));

  function show(i: number): void {
    if (signal.aborted || !has(i) || !isSeen() || (isOpen && i === at && modal.where)) {
      // the page has opened the window itself, by `showModal()` or a button with `command`: nobody would see it, and it would hold the page
      if (!signal.aborted && !isOpen && panel.matches(":modal")) panel.close(); // destroyed, the window may be a newer copy's
      return;
    }
    if (isOpen && modal.where) return go(i);
    const was = modal.where ? homeOf(at).box : undefined;
    isOpen = true;
    wanted = hand = undefined;
    since = performance.now();
    isRtl = view.getComputedStyle(root).direction === "rtl";
    modal.show();
    room = roomNow();
    for (const other of out.keys()) raise(other); // still on its way home
    const { box } = homeOf(i);
    // it is called while another one goes home: the two halves go on to its own place from where they are
    if (was) move.set({ middle: was.top + was.height / 2 + move.at("middle") - box.top - box.height / 2 });
    else move.set({ middle: 0, shut: 0 });
    at = i;
    move.set({ word: i });
    if (out.has(i)) raise(i);
    else take(i, {});
    name();
    said.textContent = "";
    move.to({ shut: 1 }, springs.turn, { px: way() });
    move.to({ [`open${i}`]: 1, [`row${i}`]: 0, middle: 0, ...holds(i, { x: 0, y: 0, times: 1 }) }, springs.sheet, { px: way() });
    frame();
    tell();
  }

  /** `speeds`: how fast the hand had it when it let go. It runs out in the direction it was thrown, on the way home. */
  function close(speed: Spot = { x: 0, y: 0 }): void {
    if (!isOpen || signal.aborted) return;
    isOpen = false;
    wanted = hand = undefined;
    fingers.clear();
    stage.removeAttribute("data-xpui-held");
    modal.leave();
    const focused = root.ownerDocument.activeElement;
    if (!focused || focused === root.ownerDocument.body || root.contains(focused)) places[at]!.focus({ preventScroll: true });
    for (const i of out.keys()) {
      raise(i); // the window has been put over it
      move.to({ [`open${i}`]: 0, [`lift${i}`]: 0 }, springs.sheet, { px: way() });
    }
    if (out.has(at)) {
      raise(at);
      const { x, y } = heldOf(at);
      const runs = 1 / Math.sqrt(springs.sheet.stiffness); // as far as it goes with that speed without turning round
      move.to({ [`x${at}`]: x + speed.x * runs, [`y${at}`]: y + speed.y * runs }, springs.sheet, { speeds: { [`x${at}`]: speed.x, [`y${at}`]: speed.y } });
    }
    move.to({ shut: 0 }, springs.turn, { px: way() });
    frame();
    tell();
  }
  /** The page has hidden it, or taken it away: nobody sees it go, so it is home at once, and the page is live again. */
  function gone(): void {
    if (!isOpen || (isSeen() && !isAdrift())) return;
    close();
    for (const i of out.keys()) move.set({ [`open${i}`]: 0, [`lift${i}`]: 0, ...holds(i, { x: 0, y: 0, times: 1 }) });
    move.set({ shut: 0 });
    frame();
  }

  function end(): void {
    modal.end();
    for (const part of [above, below, foot, sign, ...words.flat()]) part.removeAttribute("style");
  }

  /** The neighbours come out of their places while the page is shut, so nobody sees them go. */
  function fetch(i: number): void {
    if (!has(i) || out.has(i)) return;
    take(i, { [`open${i}`]: 1, [`row${i}`]: move.at(`row${at}`) + i - at, [`lift${i}`]: 0 });
  }
  function go(to: number, speed = 0): void {
    if (!isOpen || !has(to)) return;
    if (move.at("shut") <= 0.995) return void (wanted = to); // seen through the gap, they would jump
    for (let i = Math.min(at, to); i <= Math.max(at, to); i++) fetch(i);
    const speeds: Record<string, number> = { word: -speed };
    const targets: Record<string, number> = { word: to };
    const back: Record<string, number> = {};
    for (const i of out.keys()) {
      targets[`row${i}`] = i - to;
      if (speed) speeds[`row${i}`] = speed;
      Object.assign(back, holds(i, { x: 0, y: 0, times: 1 }));
    }
    if (!speed) delete speeds["word"];
    move.to(targets, springs.sheet, { px: step(), speeds });
    move.to(back, springs.sheet, { px: way() });
    const isOther = to !== at;
    at = to;
    name();
    if (isOther) {
      said.textContent = [words[0]![at]?.textContent, words[1]![at]?.textContent].filter(Boolean).join(", ");
      tell();
    }
    frame();
  }

  /** Closer to a point, or back. Where there is no point it is the middle. */
  function magnify(times: number, under?: Spot): void {
    const large = largeOf(at);
    const now = heldBox(large, heldOf(at));
    const point = under ?? { x: room.width / 2, y: room.foot / 2 };
    const spot = spotIn(now, point);
    const to = times > 1 ? limited(large, heldAt(large, { x: clamp(0, spot.x, 1), y: clamp(0, spot.y, 1) }, point, times)) : { x: 0, y: 0, times: 1 };
    near(times > 1);
    move.to(holds(at, to), springs.sheet, { px: way() });
    frame();
  }

  // the hand

  const spotOf = (event: Point): Spot => pointIn(stage, event);
  const middle = (): Spot => {
    const [one, two] = [...fingers.values()] as [Spot, Spot | undefined];
    return two ? { x: (one.x + two.x) / 2, y: (one.y + two.y) / 2 } : one;
  };
  const apart = (): number => {
    const [one, two] = [...fingers.values()] as [Spot, Spot | undefined];
    return two ? Math.max(1, Math.hypot(one.x - two.x, one.y - two.y)) : 1;
  };
  function grab(mode: Hand["mode"]): void {
    const from = middle();
    hand = { from, since: heldOf(at), row: move.at(`row${at}`), spot: { x: 0.5, y: 0.5 }, mode, trail: [{ at: from, time: performance.now() }], apart: apart() };
  }
  /** It is in the hand from here on, wherever it was on its way. */
  function catchIt(mode: Hand["mode"]): void {
    const large = largeOf(at);
    const box = boxOf(at, homeOf(at).box, large);
    const since = mode === "swipe" ? heldOf(at) : heldAs(box, large);
    if (mode !== "swipe") move.set({ [`open${at}`]: 1, [`row${at}`]: 0, ...holds(at, since) });
    const spot = spotIn(box, hand!.from);
    hand = { ...hand!, mode, since, row: move.at(`row${at}`), spot, apart: apart() };
    stage.setAttribute("data-xpui-held", "");
  }

  function drag(): void {
    if (!hand) return;
    const now = middle();
    const [x, y] = [now.x - hand.from.x, now.y - hand.from.y];
    hand.trail = [...hand.trail.filter(({ time }) => performance.now() - time < 80), { at: now, time: performance.now() }];
    if (hand.mode === "none") {
      if (Math.hypot(x, y) < SLOP) return;
      dragged = true;
      const isRow = places.length > 1 && Math.abs(x) > Math.abs(y) && move.at("shut") > 0.995 && move.at(`open${at}`) > 0.99;
      catchIt(isClose ? "pan" : isRow ? "swipe" : "pull");
    }
    const large = largeOf(at);
    if (hand.mode === "pan") move.set(holds(at, limited(large, { x: hand.since.x + x, y: hand.since.y + y, times: hand.since.times })));
    if (hand.mode === "pinch") move.set(holds(at, heldAt(large, hand.spot, now, clamp(0.6, (hand.since.times * apart()) / hand.apart, CLOSEST))));
    if (hand.mode === "pull") {
      // it gets smaller as it goes, round the point that the hand has
      const gone = Math.abs(y) / room.height;
      move.set({ ...holds(at, heldAt(large, hand.spot, now, hand.since.times * (1 - 0.45 * Math.min(1, gone)))), shut: 1 - 0.6 * Math.min(1, gone * 1.6) });
    }
    if (hand.mode === "swipe") {
      const row = hand.row + (x * (isRtl ? -1 : 1)) / step();
      for (const i of [at - 1, at + 1]) fetch(i);
      const isEnd = (row > 0 && at === 0) || (row < 0 && at === places.length - 1);
      const to = isEnd ? row * 0.35 : row;
      for (const i of out.keys()) move.set({ [`row${i}`]: to + i - at });
      move.set({ word: at - to });
    }
    frame();
  }

  function drop(isLeft: boolean): void {
    if (!hand) return;
    const { mode, trail } = hand;
    const [first, last] = [trail[0]!, trail.at(-1)!];
    const seconds = (performance.now() - first.time) / 1000;
    const speed = seconds > 0.005 && !isLeft ? { x: (last.at.x - first.at.x) / seconds, y: (last.at.y - first.at.y) / seconds } : { x: 0, y: 0 };
    const [x, y] = [last.at.x - hand.from.x, last.at.y - hand.from.y];
    hand = undefined;
    stage.removeAttribute("data-xpui-held");
    if (mode === "none") return;
    const back = (): void => {
      near();
      move.to({ shut: 1 }, springs.turn, { px: way() });
      move.to({ [`open${at}`]: 1, ...holds(at, { x: 0, y: 0, times: 1 }) }, springs.sheet, { px: way(), speeds: { [`x${at}`]: speed.x, [`y${at}`]: speed.y } });
      frame();
    };
    if (mode === "pull") {
      const isOut = !isLeft && Math.abs(y + speed.y * AHEAD_S) > PULLED && y * (y + speed.y * AHEAD_S) > 0;
      return isOut ? close(speed) : back();
    }
    if (mode === "swipe") {
      const side = isRtl ? -1 : 1;
      const ahead = ((x + speed.x * AHEAD_S) * side) / room.width;
      const to = isLeft || Math.abs(ahead) < 0.25 || ahead * x * side < 0 ? at : at - Math.sign(ahead);
      return go(has(to) ? to : at, (speed.x * side) / step());
    }
    if (move.at(`times${at}`) < 1.02) return back();
    // a magnified picture runs out, and stops at its edge
    near(true);
    const large = largeOf(at);
    const now = heldOf(at);
    const ahead = mode === "pan" ? AHEAD_S : 0;
    move.to(holds(at, limited(large, { x: now.x + speed.x * ahead, y: now.y + speed.y * ahead, times: now.times })), springs.follow, { px: way() });
    frame();
  }

  stage.addEventListener("pointerdown", (event) => {
    if (!isOpen || event.button !== 0 || fingers.size > 1) return;
    stage.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, spotOf(event));
    if (fingers.size === 1) {
      dragged = false;
      return grab("none");
    }
    dragged = true;
    grab("none");
    catchIt("pinch");
  }, { signal });
  stage.addEventListener("pointermove", (event) => {
    if (!isOpen) return;
    const spot = spotOf(event);
    if (fingers.has(event.pointerId)) {
      fingers.set(event.pointerId, spot);
      return drag();
    }
    if (event.pointerType !== "touch") stage.toggleAttribute("data-xpui-over", isIn(boxOf(at, homeOf(at).box, largeOf(at)), spot));
  }, { signal });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    stage.addEventListener(type, ({ pointerId }) => {
      if (!fingers.delete(pointerId)) return;
      if (fingers.size === 0) return drop(type !== "pointerup");
      // one of two fingers is still there, and goes on with it
      if (move.at(`times${at}`) <= 1.02) return drop(true);
      near(true);
      grab("none");
      catchIt("pan");
    }, { signal });
  }

  stage.addEventListener("click", (event) => {
    if (dragged) return void (dragged = false);
    if (event.detail === 0) return magnify(isClose ? 1 : options.closer);
    if (performance.now() - since < DOUBLE_MS) return;
    const spot = spotOf(event);
    if (!isIn(boxOf(at, homeOf(at).box, largeOf(at)), spot)) return close();
    magnify(isClose ? 1 : options.closer, spot);
  }, { signal });
  find("close").addEventListener("click", () => close(), { signal });
  previous?.addEventListener("click", () => go((wanted ?? at) - 1), { signal });
  next?.addEventListener("click", () => go((wanted ?? at) + 1), { signal });

  panel.addEventListener("keydown", (event) => {
    if (!isOpen || event.ctrlKey || event.metaKey || event.altKey) return;
    const [x, y] = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[event.key] ?? [0, 0];
    const to = { Home: 0, End: places.length - 1 }[event.key];
    if (x || y) {
      if (isClose) {
        const now = heldOf(at);
        move.to(holds(at, limited(largeOf(at), { x: now.x - x * NUDGE, y: now.y - y * NUDGE, times: now.times })), springs.follow, { px: way() });
        frame();
      } else if (x) go((wanted ?? at) + x * (isRtl ? -1 : 1));
    } else if (to !== undefined) go(to);
    else if (event.key === "+" || event.key === "=") magnify(clamp(1, (isClose ? move.at(`times${at}`) : 1) * 1.6, CLOSEST));
    else if (event.key === "-") magnify(Math.max(1, move.at(`times${at}`) / 1.6));
    else if (!/^Page|^ $/.test(event.key) || (event.target as Element).closest("button")) return;
    event.preventDefault();
  }, { signal });
  panel.addEventListener("wheel", (event) => {
    event.preventDefault(); // the page behind it stays where it is
    if (!isOpen || hand || move.moves(`open${at}`)) return;
    const large = largeOf(at);
    const now = heldOf(at);
    if (event.ctrlKey) {
      const times = clamp(1, now.times * Math.exp(-event.deltaY / 120), CLOSEST);
      const spot = spotOf(event);
      near(times > 1);
      move.set(holds(at, limited(large, heldAt(large, spotIn(heldBox(large, now), spot), spot, times))));
    } else if (isClose) move.set(holds(at, limited(large, { ...now, x: now.x - event.deltaX, y: now.y - event.deltaY })));
    frame();
  }, { signal, passive: false });

  // on the page

  putBack(signal, [[root, "data-xpui-live"], [stage, "aria-label", "aria-pressed"], [previous, "aria-disabled"], [next, "aria-disabled"], ...words.flat().map((word) => [word, "aria-hidden"] as const)]);
  root.setAttribute("data-xpui-live", "");
  places.forEach((place, i) => {
    onTouch(place, signal, {
      near: (on) => place.toggleAttribute("data-xpui-near", on && !out.has(i)),
      press: () => place.setAttribute("data-xpui-pressed", ""),
      release: () => place.removeAttribute("data-xpui-pressed"),
    });
    place.addEventListener("click", (event) => {
      // a link's own ways of opening stay the browser's
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
      event.preventDefault();
      show(i);
    }, { signal });
  });
  const redraw = (): void => void (modal.where && frame());
  // `hidden` on it or around it, or out of the page: its size goes to nothing, and it leaves the screen
  const isSeen = (): boolean => root.isConnected && root.checkVisibility();
  /**
   * Moved in one go (taken out and put in again in one task), it is still open but no longer over the page, and its pictures are no
   * longer above everything. No observer hears of it: the next frame or the next press, key or wheel does.
   */
  // a dialog that was moved keeps `open`; one the page has closed has lost it, and goes home through `close` as usual
  const isAdrift = (): boolean => isOpen && modal.where === "over" && panel.open && !panel.matches(":modal");
  for (const type of ["pointerdown", "keydown", "wheel", "focusin"] as const) {
    root.ownerDocument.addEventListener(type, () => void (isOpen && gone()), { signal, capture: true, passive: true });
  }
  watchSeen(root, signal, gone);
  const sizes = new view.ResizeObserver(gone);
  sizes.observe(root);
  signal.addEventListener("abort", () => sizes.disconnect());
  view.addEventListener("resize", redraw, { signal });
  root.ownerDocument.addEventListener("scroll", redraw, { signal, capture: true, passive: true });

  signal.addEventListener("abort", () => {
    const wasOpen = isOpen;
    isOpen = false;
    if (wasOpen) tell(); // destroyed while it was open: for the page, it has closed
    for (const i of [...out.keys()]) bringBack(i);
    for (const part of [above, below, foot, sign, ...words.flat()]) part.removeAttribute("style");
    for (const place of places) for (const mark of ["near", "pressed"]) place.removeAttribute(`data-xpui-${mark}`);
    stage.removeAttribute("data-xpui-over");
    stage.removeAttribute("data-xpui-held");
    said.textContent = "";
  });

  return {
    /** Opens that picture, or goes on to it. The first is 0. */
    open: (i = 0): void => show(i),
    close: (): void => close(),
  };
});
