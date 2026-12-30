import { announce, prepareAnnounce } from "../../behaviours/announce.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings, millisecondsOf } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs, times } from "../../tokens/motion.ts";
import { mountButtons } from "../button/inside.ts";
import { createSheets, type Box, type Sheet } from "./sheets.ts";
import { createTurnNumber, isSameButNumber, release, unturn } from "./turn.ts";

export const defaults = { seconds: 6 };

/** Events dispatched on the root element. */
export const events = { act: "xpui-toast-act", close: "xpui-toast-close" } as const;

/** Why a message went: its time was over, its answer or its cross was pressed, it was pushed out, a newer one came, or a script took it away. */
export type Gone = "time" | "act" | "close" | "swipe" | "newer" | "call";

export interface ToastOptions {
  /** What can still be done about it: "Undo". */
  readonly act?: string | undefined;
  /** Comes back with the events: which files, which project. */
  readonly value?: string | undefined;
  /** Something went wrong. It has the sign for it, and a newer message waits until it has gone. With an answer it stays until somebody gives one, else twice as long. */
  readonly trouble?: boolean;
  /** Instead of the time they usually have. `Infinity`: until somebody answers or closes it. */
  readonly seconds?: number;
  /** Where the focus goes after it, if what had it before is gone by then. Without it, what has it now. */
  readonly from?: HTMLElement;
  /**
   * The elements it is about, such as the rows that were archived. Show it first, and then take them out of the page: those that
   * stand in it become the toast. After its answer those that stand in the page again come back out of it.
   */
  readonly takes?: readonly HTMLElement[];
}

interface Message {
  readonly words: string;
  readonly options: ToastOptions;
  readonly from: Element | null;
  /** As soon as it is on show. */
  part?: HTMLElement;
  /** How long it stays in all, in ms. */
  ms?: number;
  /** The line at the edge gets shorter, and nothing else counts the time: what is seen is what is left. */
  time?: Animation;
  /** Its words can be read. Only then does its time begin. */
  isRead?: boolean;
  /** How many times the count had changed in the same message when this one was said. */
  count?: number;
}

/** Let go after this many px it is out, and after fewer if it was a flick. */
const OUT = 90;
const FLICK = 18;
const FLICK_MS = 220;
/** How far it flies: past the edge of any window that it stands near. */
const AWAY = 420;
/** Whoever lets go of it at the last moment can still press the answer. */
const GRACE_MS = 1500;
/** Several push together in the page, and are one row when this few px of it are left. Then that row sets off, or opens again. */
const TOGETHER = 10;
/** This near its place, in px, it begins to turn from the row into the message. */
const TURNS = 40;
/** How far the words travel in that, in px, more or less. */
const DRUM = 72;
/** From here on its words can be read. */
const READ = 0.9;
/** What joins a toast that stands there ends this far inside it, so that the line at the edge stays in sight. */
const INSIDE = 2;
/** What the words have to know of the sheet that they are on. */
const SIDES = ["x", "y", "w", "h"] as const;
/** More than this many are not told apart on the way. */
const MOST = 8;

/**
 * What has just happened, in a few words, at the edge of the window: one surface with its answer inside, and one message at a
 * time. What it is about becomes that surface, and goes back out of it. The line at its edge is the time that it really has left.
 */
export const mount = createMount(defaults, (context) => {
  const { root, options, motion, signal } = context;
  const place = root.querySelector<HTMLElement>(".xpui-toast__place")!;
  const surface = root.querySelector<HTMLElement>(".xpui-toast__surface")!;
  const model = root.querySelector("template")!;
  const turnNumber = createTurnNumber({ root: place, motion, signal });
  const stands = !place.hasAttribute("popover");
  const standing = surface.firstElementChild as HTMLElement | null;
  const standingWords = standing?.querySelector(".xpui-toast__words")?.textContent ?? ""; // its own words, whatever a count has made of them since
  const standingName = standing?.querySelector(".xpui-toast__close")?.getAttribute("aria-label") ?? null; // and the name of its cross
  const page = root.ownerDocument;
  const view = page.defaultView as Window & typeof globalThis;

  let shown: Message | undefined;
  let waiting: Message[] = [];
  let pointed = false; // by a mouse
  let was: Element | null = null; // what had the focus before it came here
  let leaves = false; // the surface itself is on its way out
  let base: Sheet | undefined; // the sheet that is the toast
  let closed: Animation | undefined; // the time of the message that has just closed, standing still until it has gone
  let turns: (() => void) | undefined; // a count that turns as soon as what it counts is there
  let counted = 0; // how far the count on show has got
  let drag: { readonly pointer: number; readonly from: number; readonly since: number; x: number } | undefined;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  /** Elements of the page that are back in their place, and unseen until their surface is. */
  const unseen = new Map<Element, Animation>();
  /** What some sheets do next, as soon as they are near where they are going. The movement runs on into it. */
  let steps: { readonly sheets: readonly Sheet[]; readonly near: number; run(): void }[] = [];

  const layer = page.createElement("div");
  layer.className = "xpui-toast__sheets";
  layer.setAttribute("aria-hidden", "true");
  surface.prepend(layer);
  const ring = model.content.querySelector(".xpui-toast__time")!.cloneNode(true) as SVGElement;
  const line = ring.firstElementChild!;

  const find = (inside: Element | undefined, name: string): HTMLElement | null => inside?.querySelector(`.xpui-toast__${name}`) ?? null;
  const parts = (): HTMLElement[] => [...surface.querySelectorAll<HTMLElement>(".xpui-toast__message")];
  const tell = (type: string, { words, options: { value } }: Message, more: object = {}): void =>
    void root.dispatchEvent(new CustomEvent(type, { bubbles: true, detail: { words, value: value ?? null, ...more } }));
  /** Out is towards the edge of the window that it stands at. */
  const way = (): 1 | -1 => ((view.getComputedStyle(place).direction === "rtl") !== (root.getAttribute("data-xpui-align") === "start") ? -1 : 1);
  const hasFocus = (): boolean => place.contains(page.activeElement);

  function after(ms: number, run: () => void): void {
    if (ms === 0) return run();
    const timer = setTimeout(() => {
      timers.delete(timer);
      run();
    }, ms);
    timers.add(timer);
  }
  /** As long as words take to go, at the page's own speed. */
  const pressMs = (): number => (motion.reduced ? 0 : (millisecondsOf(view.getComputedStyle(root).getPropertyValue("--xpui-time-press")) ?? times.press));

  /**
   * The whole toast: `sunk` below its place, or pushed `aside`. `ink` is 0 as a row of the page and 1 as the message. It turns like a
   * drum: the row goes out at the top and the message comes in from below, so on the way back everything is the same.
   */
  const movement = createSprings({ root, motion, signal }, { sunk: 0, aside: 0, ink: 1 }, (now) => {
    const ink = now.ink ** 2 * (3 - 2 * now.ink); // it sets off and lands softly on both sides, and no thin line of the other one is left over
    for (const [name, value] of Object.entries({ ...now, ink })) place.style.setProperty(`--xpui-toast-${name}`, String(value));
    place.toggleAttribute("data-xpui-turns", now.ink < 1);
    place.toggleAttribute("data-xpui-sinks", stands && now.sunk !== 0);
    if (shown && !shown.isRead && now.ink > READ) read(shown);
    if (!leaves || (now.sunk < deep && Math.abs(now.aside) < AWAY)) return;
    clear();
    next();
  });
  let deep = 1;

  const { all, add } = createSheets(context, layer, (sheet, hasLanded) => {
    // the words are on it, and never outside it
    if (sheet.node.hasAttribute("data-xpui-base")) for (const side of SIDES) place.style.setProperty(`--xpui-toast-on-${side}`, String(sheet.now()[side]));
    for (const step of steps.filter(({ sheets }) => sheets.includes(sheet))) {
      if (!step.sheets.every((one) => one.left() < step.near)) continue;
      steps = steps.filter((one) => one !== step);
      return step.run();
    }
    if (!hasLanded || steps.some(({ sheets }) => sheets.includes(sheet))) return;
    if (sheet.bound === "home") return land(sheet);
    if (sheet === base) return layer.removeAttribute("data-xpui-moves"); // from here on it is as large as its words need, without a script
    sheet.remove();
    if (areAllThere()) turns?.();
  });
  const areAllThere = (): boolean => ![...all].some((sheet) => sheet !== base && sheet.bound === "toast");

  /**
   * How far down it has to go until nothing of it is left: past the edge of the window. As a part of the page it goes into its own
   * lower edge, like a sheet into a drawer.
   */
  function measureDepth(): number {
    const { bottom, height } = place.getBoundingClientRect();
    return stands ? surface.offsetHeight * 1.3 : Math.max(0, view.innerHeight - bottom) + height + 24; // and its shadow
  }

  /** Nothing is on show. */
  function clear(): void {
    closed?.cancel();
    closed = undefined;
    leaves = pointed = false; // what is gone is never left by a pointer
    drag = base = turns = undefined;
    counted = 0; // nothing on show is counted any more
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    for (const sheet of [...all]) sheet.remove();
    steps = [];
    for (const one of [...unseen.keys()]) reveal(one);
    for (const part of parts()) drop(part);
    for (const name of ["moves", "timed", "waits", "read"]) layer.removeAttribute(`data-xpui-${name}`); // nothing is on show: nothing is timed, held or read
    movement.set({ sunk: 0, aside: 0, ink: 1 });
    if (!stands && place.matches(":popover-open")) place.hidePopover();
  }
  const next = (): void => void (waiting.length > 0 && put(waiting.shift()!));

  /** A modal dialog that it is not in covers it. */
  const isBehind = (): boolean => [...page.querySelectorAll("dialog:modal")].some((dialog) => !dialog.contains(root));

  /** The time stands still only for someone who is on the message itself, or can't see it at all. */
  function hold(): void {
    const { time, ms = 0, isRead } = shown ?? {};
    if (!time) return;
    const isHeld = pointed || drag !== undefined || hasFocus() || page.hidden || isBehind();
    layer.toggleAttribute("data-xpui-waits", isHeld);
    if (isHeld || !isRead) return time.pause();
    if (time.playState === "paused" && Number(time.currentTime) > ms - GRACE_MS) time.currentTime = Math.max(0, ms - GRACE_MS);
    time.play();
  }

  /** The surface is there, and so are the words. */
  function read(message: Message): void {
    message.isRead = true;
    layer.setAttribute("data-xpui-read", "");
    hold();
  }

  function build({ words, options: { act, value, trouble } }: Message): HTMLElement {
    const part = model.content.firstElementChild!.cloneNode(true) as HTMLElement;
    if (value !== undefined) part.setAttribute("data-xpui-value", value);
    if (!trouble) {
      part.removeAttribute("data-xpui-trouble");
      part.querySelector(".xpui-sign")?.remove();
    }
    const answer = find(part, "act")!;
    if (act === undefined) answer.remove();
    else answer.textContent = act;
    find(part, "words")!.textContent = words;
    nameCross(part, words);
    return part;
  }
  const nameCross = (part: HTMLElement, words: string): void =>
    find(part, "close")!.setAttribute("aria-label", `${find(model.content as never, "close")!.getAttribute("aria-label")}: ${words}`);

  const boxOf = (element: Element): Box => {
    const [at, from] = [element.getBoundingClientRect(), place.getBoundingClientRect()];
    const scale = place.offsetWidth / from.width || 1; // the page can zoom what is around it
    return { x: (at.left - from.left) * scale, y: (at.bottom - from.bottom) * scale, w: at.width * scale, h: at.height * scale, up: 0 };
  };
  /** Those that can be seen in the page, from the top down. With less movement nothing travels. */
  const seen = (elements: readonly HTMLElement[] = []): HTMLElement[] =>
    motion.reduced ? [] : elements
      .filter((one) => one.isConnected)
      .map((one) => [one, one.getBoundingClientRect()] as const)
      .filter(([, { top, bottom, width }]) => width > 0 && bottom > 0 && top < view.innerHeight)
      .sort(([, a], [, b]) => a.top - b.top)
      .map(([one]) => one)
      .slice(0, MOST);
  /** Of several, where they are one row: the place that is nearest to the toast. */
  const nearest = (boxes: readonly Box[]): Box => ({ ...boxes.reduce((near, box) => (Math.abs(box.y) < Math.abs(near.y) ? box : near)), up: 1 });

  const whole = (): Box => ({ x: 0, y: 0, w: surface.offsetWidth, h: surface.offsetHeight, up: 1 });
  const inside = ({ w, h, ...box }: Box): Box => ({ ...box, x: box.x + INSIDE, y: box.y - INSIDE, w: w - 2 * INSIDE, h: h - 2 * INSIDE });

  function hide(element: HTMLElement): void {
    if (!unseen.has(element)) unseen.set(element, element.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 0, fill: "both", easing: "linear" }));
  }
  function reveal(element: Element): void {
    unseen.get(element)?.cancel();
    unseen.delete(element);
  }

  /** A message that is gone takes its rolling number with it. */
  function drop(part: HTMLElement): void {
    release(part);
    part.remove();
  }

  function leave(part: HTMLElement, ms: number): void {
    part.setAttribute("inert", "");
    part.setAttribute("data-xpui-is", "leaving");
    after(ms, () => drop(part));
  }

  /** Takes the place of what is there, and the surface changes its height once. A count that turns stays the same message: its new letters are cut in behind an edge (turn.ts). Another message: the old words go out, the new ones come in. */
  function put(message: Message): void {
    const spent = shown?.time?.effect?.getComputedTiming().progress ?? 0;
    shown?.time?.cancel();
    const aside = movement.now.aside !== 0;
    const old = shown; // it is told that a newer one has come, wherever it stood
    const same = aside ? undefined : old; // pushed away, or about to be: the new one comes up afresh, and builds its own words, never those of the one that is gone
    const { act, trouble = false, seconds = trouble && act !== undefined ? Infinity : options.seconds * (act === undefined ? 1 : 4 / 3) * (trouble ? 2 : 1) } = message.options;
    if (aside) clear();
    leaves = false;
    drag = undefined;
    const ms = pressMs();
    const had = hasFocus();
    const before = base && surface.offsetHeight;
    closed?.cancel();
    closed = undefined;

    const isCounted = same !== undefined && same.options.act === act && !same.options.trouble && !trouble && isSameButNumber(same.words, message.words);
    const part = (message.part = isCounted ? same.part! : build(message));
    const count = (message.count = isCounted ? (same.count ?? 0) + 1 : 0);
    shown = message;
    // each one is counted as it gets there, however quickly the next one follows
    const turn = (): void => {
      if (turns === turn) turns = undefined;
      if (!isCounted || shown?.part !== part || count <= counted) return;
      counted = count;
      turnNumber(find(part, "words")!, message.words);
    };
    turns = isCounted ? turn : undefined;
    if (isCounted) nameCross(part, message.words);
    else {
      counted = 0;
      if (movement.now.sunk > deep * 0.6) for (const one of parts()) drop(one); // it had nearly gone: the new words come up with it
      const others = parts();
      for (const one of others) leave(one, ms);
      if (others.length > 0) part.setAttribute("data-xpui-is", "next");
      const keeps = same !== undefined && same.options.act === act && !same.options.trouble && !trouble; // the same buttons
      for (const one of [...others, part]) one.toggleAttribute("data-xpui-keeps", keeps);
      surface.append(part);
    }

    if (!stands) {
      // over a dialog that has opened since. With `source`, Tab goes from there into the message, where the browser can
      if (isBehind() && place.matches(":popover-open") && !hasFocus()) place.hidePopover();
      if (!place.matches(":popover-open")) place.showPopover({ source: message.from ?? undefined } as never);
    }

    const goal = whole();
    const isFresh = base === undefined;
    const rows = seen(message.options.takes);
    const boxes = rows.map(boxOf);
    const sets: Sheet[] = [];
    rows.forEach((row, i) => {
      let sheet = [...all].find(({ of, bound }) => of === row && bound === "home");
      steps = steps.filter(({ sheets }) => !sheet || !sheets.includes(sheet)); // it was on its way back
      sheet ??= add(row, boxes[i]!);
      sheet.bound = "toast";
      sets.push(sheet);
    });
    for (const one of message.options.takes ?? []) reveal(one);
    if (isFresh && sets[0]) {
      be(sets[0]); // the uppermost lies on the others, and its words can be read all the way
      movement.set({ ink: movement.now.ink < 1 ? movement.now.ink : 0 });
    } else if (isFresh) {
      be(add(undefined, goal)); // whole, from below the edge
      movement.set({ sunk: (deep = measureDepth()), ink: 1 });
    } else {
      if (!layer.hasAttribute("data-xpui-moves")) base!.put({ ...goal, h: before! });
      layer.setAttribute("data-xpui-moves", ""); // before it goes: where it stands there already, that is over at once
      base!.go(goal);
    }
    if (isFresh) layer.setAttribute("data-xpui-moves", "");
    movement.to({ sunk: 0 }, springs.sheet, { sunk: 1 });
    if (sets.length > 0) {
      const travel = (): void => {
        for (const sheet of sets) if (all.has(sheet) && sheet.bound === "toast") sheet.go(sheet === base ? whole() : inside(whole()));
        if (isFresh && shown) steps.push({ sheets: [base!], near: TURNS, run: () => movement.to({ ink: 1 }, springs.turn, { ink: DRUM }) });
        if (!isFresh) steps.push({ sheets: sets, near: TURNS / 2, run: turn }); // it is under the message already
      };
      if (sets.length === 1) travel();
      else {
        const one = nearest(boxes);
        steps.push({ sheets: sets, near: TOGETHER, run: travel });
        for (const sheet of sets) sheet.go(sheet === sets[0] ? one : inside(one), springs.touch);
      }
    } else if (!isFresh) movement.to({ ink: 1 }, springs.turn, { ink: DRUM });

    if (Number.isFinite(seconds)) {
      message.ms = seconds * 1000;
      message.time = line.animate([lineAt(1), lineAt(0)], { duration: message.ms, fill: "both", easing: "linear" });
      message.time.onfinish = () => close(message, "time");
      // a line that has run already fills up again, and is never longer from one frame to the next
      if (spent > 0 && !motion.reduced) line.animate([{ ...lineAt(1 - spent), offset: 0 }], { duration: 3 * ms });
    }
    layer.toggleAttribute("data-xpui-timed", message.ms !== undefined);
    if (had) (find(part, "act") ?? find(part, "close"))!.focus({ preventScroll: true }); // the same words again, in front of someone

    if (movement.now.ink > READ) read(message);
    if (areAllThere()) turns?.();
    hold();
    announce(root, message.words);
    if (old) tell(events.close, old, { reason: "newer" });
  }

  /** It is the toast from now on, and carries the line. It lies on the others. */
  function be(sheet: Sheet): void {
    base = sheet;
    for (const { node } of all) node.removeAttribute("data-xpui-base");
    sheet.node.setAttribute("data-xpui-base", "");
    sheet.node.append(ring);
    layer.append(sheet.node);
    layer.removeAttribute("data-xpui-read");
  }
  /** The line, from both sides towards the answer at its end. The path begins at the upper left, and `middle` is at the right. */
  function lineAt(share: number): { strokeDasharray: string; strokeDashoffset: string } {
    const { offsetWidth: w, offsetHeight: h } = surface;
    const round = Number.parseFloat(view.getComputedStyle(surface).borderTopLeftRadius) - 1 || 0; // the line runs 1px inside
    const middle = w > 0 ? (w - 2 + (h - 2) / 2 - round * (3 - Math.PI / 2)) / (2 * (w + h - 4) - round * (8 - 2 * Math.PI)) : 0.5;
    return { strokeDasharray: `${share} ${1 - share}`, strokeDashoffset: String(share / 2 - middle) };
  }

  /** The way back: the toast is the first row again, goes up as one, and there it opens into all of them. */
  function goHome(rows: readonly HTMLElement[]): void {
    const boxes = rows.map(boxOf);
    const one = nearest(boxes);
    const stays = shown !== undefined; // it still says something
    if (!layer.hasAttribute("data-xpui-moves")) base!.put(whole());
    layer.setAttribute("data-xpui-moves", "");
    const start = base!.now();
    const sheets = rows.map((row, i) => {
      let sheet = !stays && i === 0 ? base! : [...all].find(({ of, bound }) => of === row && bound === "toast" && of !== base?.of);
      if (sheet) sheet.wear(row);
      else sheet = add(row, inside(start));
      sheet.of = row;
      sheet.bound = "home";
      return sheet;
    });
    for (const row of rows) hide(row);
    steps = [];
    for (const sheet of [...all]) if (!sheets.includes(sheet) && sheet !== base) sheet.remove();
    if (!stays) {
      base = undefined;
      layer.removeAttribute("data-xpui-read");
      movement.to({ ink: 0 }, springs.touch, { ink: DRUM });
    }
    const open = (): void => sheets.forEach((sheet, i) => all.has(sheet) && sheet.bound === "home" && sheet.go(boxOf(rows[i]!)));
    if (sheets.length === 1) return open();
    steps.push({ sheets, near: 24, run: open });
    for (const sheet of sheets) sheet.go(sheet === sheets[0] ? one : inside(one), springs.turn);
  }
  function land(sheet: Sheet): void {
    reveal(sheet.of!);
    sheet.remove();
    if (all.size > 0 || shown) return;
    clear();
    next();
  }

  function close(message: Message, reason: Gone): void {
    if (message !== shown || signal.aborted) return;
    const had = hasFocus();
    message.time?.pause();
    closed = message.time; // it stands still as long as the message is on its way out, and is let go of when that is over
    shown = turns = undefined;
    if (had) {
      const back = [was, message.from, find(root, "opener")].find((at) => at?.isConnected && at !== page.body);
      (back as HTMLElement | undefined)?.focus({ preventScroll: true });
    }
    message.part!.setAttribute("inert", "");
    tell(events.close, message, { reason });
    if (reason === "act") tell(events.act, message); // the focus is back when the page does its work
    const home = reason === "act" ? seen(message.options.takes) : [];
    if (home.length > 0) return goHome(home);
    if (shown) return; // the page has answered already
    if (reason !== "swipe" && waiting.length > 0) return next();
    leaves = true;
    deep = measureDepth();
    if (reason === "swipe") movement.to({ aside: AWAY * way() }, springs.touch);
    else movement.to({ sunk: deep }, springs.sheet, { sunk: 1 });
  }

  /** What has gone wrong is not pushed away, and neither is what has the focus. Said again, it is seen again. */
  const mustWait = (words: string): boolean => shown !== undefined && shown.words !== words && (shown.options.trouble === true || hasFocus());

  /** Says it once, to the eye and to the ear, and leaves the focus alone. Gives back the way to take it away again. */
  function show(words: string, its: ToastOptions = {}): () => void {
    if (signal.aborted) return () => {};
    const message: Message = { words, options: its, from: its.from ?? (hasFocus() ? (shown?.from ?? null) : page.activeElement) };
    if (mustWait(words)) {
      // what went wrong comes first, and of the good news only the newest is still worth reading
      const troubles = [...waiting, message].filter(({ options: { trouble } }) => trouble);
      waiting = [...troubles, ...(its.trouble ? waiting.filter(({ options: { trouble } }) => !trouble) : [message])];
    } else put(message);
    return () => {
      waiting = waiting.filter((other) => other !== message);
      close(message, "call");
    };
  }

  /** What a count or a newer message has written into the one that stood there from the start: its words, the name of its cross, and what said that its buttons stay. */
  function bringBack(part: HTMLElement): void {
    part.removeAttribute("data-xpui-keeps");
    const words = find(part, "words")!;
    words.textContent = standingWords;
    unturn(words);
    const cross = find(part, "close")!;
    if (standingName === null) cross.removeAttribute("aria-label");
    else cross.setAttribute("aria-label", standingName);
  }

  /** The one that stands there from the start has all its time: nothing has happened yet. */
  function stand(): void {
    surface.setAttribute("data-xpui-live", "");
    if (!standing) return;
    const words = standingWords;
    bringBack(standing);
    shown = { words, options: { value: standing.getAttribute("data-xpui-value") ?? undefined, trouble: standing.hasAttribute("data-xpui-trouble") }, from: null, part: standing, isRead: true };
    surface.append(standing);
    standing.removeAttribute("inert");
    standing.removeAttribute("data-xpui-is");
    be(add(undefined, whole()));
  }

  root.addEventListener("click", ({ target }) => {
    const opener = (target as Element).closest<HTMLElement>("[data-xpui-says]");
    if (!opener) return;
    const [words, act, value] = ["says", "act", "value"].map((name) => opener.getAttribute(`data-xpui-${name}`) ?? undefined);
    show(words!, { act, value, trouble: opener.hasAttribute("data-xpui-trouble"), from: opener });
  }, { signal });

  place.addEventListener("click", ({ target }) => {
    const button = (target as Element).closest("button");
    if (button && shown?.part!.contains(button)) close(shown, button.matches(".xpui-toast__act") ? "act" : "close");
  }, { signal });

  for (const type of ["pointerenter", "pointerleave"] as const) {
    surface.addEventListener(type, ({ pointerType }) => {
      if (pointerType === "touch") return;
      pointed = type === "pointerenter";
      hold();
    }, { signal });
  }
  place.addEventListener("focusin", ({ relatedTarget }) => {
    if (relatedTarget && !place.contains(relatedTarget as Node)) was = relatedTarget as Element;
  }, { signal });
  place.addEventListener("focusout", ({ relatedTarget }) => {
    if (place.contains(relatedTarget as Node | null)) return;
    hold();
    if (waiting.length > 0 && shown && !shown.options.trouble) next();
  }, { signal });
  // a dialog that opens or closes says so in one of these, the page that is hidden in the last
  for (const type of ["focusin", "toggle", "close", "visibilitychange"]) page.addEventListener(type, hold, { signal, capture: true });
  // what is on its way to a row goes where the row is now
  page.addEventListener("scroll", () => {
    for (const sheet of all) if (sheet.bound === "home" && steps.length === 0 && sheet.of?.isConnected) sheet.go(boxOf(sheet.of));
  }, { signal, capture: true, passive: true });
  // asked for less movement on the way: everything is where it was going
  motion.onChange((reduced) => {
    while (reduced && steps.length > 0) steps.shift()!.run();
    if (reduced) for (const sheet of [...all]) sheet.go(sheet.goal);
  });

  place.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented || !shown) return;
    event.preventDefault();
    close(shown, "close");
  }, { signal });
  page.addEventListener("keydown", (event) => {
    if (event.key !== "F8" || event.defaultPrevented || !shown) return;
    event.preventDefault();
    (find(shown.part, "act") ?? find(shown.part, "close"))!.focus();
  }, { signal });

  // pushed to the side it goes. The page still scrolls under a finger that moves up or down, and takes the finger then
  surface.addEventListener("pointerdown", (event) => {
    if (!shown || !event.isPrimary || event.button !== 0 || (event.target as Element).closest("button")) return;
    surface.setPointerCapture(event.pointerId); // or it is never let go of outside the window
    drag = { pointer: event.pointerId, from: pointIn(place, event).x, since: event.timeStamp, x: 0 };
    hold();
  }, { signal });
  page.addEventListener("pointermove", (event) => {
    if (event.pointerId !== drag?.pointer) return;
    drag.x = pointIn(place, event).x - drag.from;
    movement.set({ aside: drag.x * way() > 0 ? drag.x : drag.x * 0.18 });
  }, { signal });
  for (const type of ["pointerup", "pointercancel"] as const) {
    page.addEventListener(type, (event) => {
      if (event.pointerId !== drag?.pointer) return;
      const out = drag.x * way();
      const isOut = type === "pointerup" && (out > OUT || (out > FLICK && event.timeStamp - drag.since < FLICK_MS));
      drag = undefined;
      if (isOut && shown) return close(shown, "swipe");
      movement.to({ aside: 0 }, springs.touch);
      hold();
    }, { signal });
  }

  mountButtons(root, signal);
  prepareAnnounce({ root, signal });
  stand();

  /** Without a word to the page. */
  function end(): void {
    shown?.time?.cancel();
    shown = undefined;
    waiting = [];
    clear();
  }

  signal.addEventListener("abort", () => {
    end();
    layer.remove();
    for (const name of ["sunk", "aside", "ink", ...SIDES.map((side) => `on-${side}`)]) place.style.removeProperty(`--xpui-toast-${name}`);
    place.removeAttribute("style");
    for (const name of ["turns", "sinks"]) place.removeAttribute(`data-xpui-${name}`);
    surface.removeAttribute("data-xpui-live");
    if (!standing) return;
    for (const name of ["inert", "data-xpui-is"]) standing.removeAttribute(name);
    bringBack(standing);
    surface.append(standing);
  });

  return {
    show,
    /** Takes it away at once, and what waits. The one that stood there from the start is back. */
    reset(): void {
      if (signal.aborted) return;
      end();
      stand();
    },
  };
});
