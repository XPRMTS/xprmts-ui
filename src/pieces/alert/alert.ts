import { announce, prepareAnnounce } from "../../behaviours/announce.ts";
import { ownId, putBack } from "../../behaviours/attributes.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { mount as mountButton } from "../button/button.ts";
import { mount as mountNumber } from "../rolling-number/rolling-number.ts";
import { moveOn, roomBelow } from "./around.ts";
import { shareOf } from "./share.ts";

export const defaults = {
  /** Milliseconds until it closes by itself, once its work is done. 0 leaves it there. */
  closesMs: 0,
};

/** What it tells the page, on its root. */
export const events = { act: "xpui-alert-act", close: "xpui-alert-close" } as const;

/** What it says from now on. What is left out stays as it is. */
export interface AlertWords {
  readonly title?: string;
  readonly text?: string;
  /** How much is ready, where the work is counted. */
  readonly ready?: number;
}

/** One piece of work, from its start to its end. Once something else has begun on the alert, it has no say any more. */
export interface AlertRun {
  /** It has got further: `{ ready: 10 }`, or other words. */
  step(words: AlertWords): void;
  /** It worked: its colour takes the whole surface, and after `closesMs` it closes. */
  done(words?: AlertWords): void;
  /** It did not: the kind of news it was, and the answer are back. */
  fail(words?: AlertWords): void;
  /** Aborted as soon as it has no say any more: give it to your own work. */
  readonly signal: AbortSignal;
}

type State = "working" | "done" | undefined;

/** Long enough to be read out. After that nobody comes across the same words a second time. */
const SAID_MS = 7000;
const SIDES = ["top", "right", "bottom", "left"] as const;
type Sides = Record<(typeof SIDES)[number], number>;

/**
 * Something the page has to say, in its own place. Its mark shows what it knows: the kind, or how much of the work is ready.
 * At work the mark grows to the edges and the whole alert is its strip. Done, its colour takes everything, and it closes.
 * The page says `start(words)` and gets the work in hand: `step({ ready: 10 })` as often as there is news, then `done` or `fail`.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const part = (name: string): HTMLElement | null => root.querySelector(`.xpui-alert__${name}`);
  const title = part("title")!;
  const text = part("text");
  const panel = part("panel")!;
  const message = part("message")!;
  const answer = part("answer");
  const mark = part("mark")!;
  const cover = part("cover")!;
  const around = part("around")!;
  const glow = part("glow")!;
  const ready = part("ready");
  const of = Number(mark.getAttribute("data-xpui-of"));
  const isRed = mark.hasAttribute("data-xpui-accent");

  putBack(signal, [
    [root, "style", "hidden", "aria-labelledby", "aria-describedby", "tabindex", "data-xpui-state", "data-xpui-settled", "data-xpui-stacked", "data-xpui-roomy", "data-xpui-wears", "data-xpui-sweeps", "inert"],
    [title, "id"], [text, "id"], [panel, "style"], [message, "style"], [mark, "data-xpui-form", "data-xpui-accent"], [around, "data-xpui-accent"], [glow, "data-xpui-accent"], [ready, "data-xpui-accent"],
  ]);
  root.setAttribute("aria-labelledby", ownId(title));
  const act = part("act");
  const button = act && mountButton(act);
  /**
   * The words on the colour, a copy for the eye. Its own words stay where they are and alone give it its size. The colour
   * lies over them, and its edge cuts the ones off as it shows the others: there is no moment without any.
   */
  function copyOn(layer: HTMLElement, name: string): (words: AlertWords) => void {
    const copy = root.ownerDocument.createElement("span");
    copy.className = name;
    copy.setAttribute("aria-hidden", "true");
    const lines = (text ? ["heading", "more"] : ["heading"]).map((line) => {
      const one = root.ownerDocument.createElement("span");
      one.className = `xpui-alert__${line}`;
      copy.append(one);
      return one;
    });
    layer.append(copy);
    signal.addEventListener("abort", () => copy.remove());
    return (words) => {
      lines[0]!.textContent = words.title ?? title.textContent;
      if (lines[1]) lines[1].textContent = words.text ?? text!.textContent;
    };
  }
  const onBlock = of > 0 ? copyOn(part("words")!, "xpui-alert__next") : copyOn(part("block")!, "xpui-alert__copy");
  const onCover = copyOn(cover, "xpui-alert__copy");
  const restingLabel = of > 0 ? copyOn(part("words")!, "xpui-alert__previous") : undefined;
  const probe = of > 0 ? undefined : copyOn(part("block")!, "xpui-alert__copy xpui-alert__probe");
  let keepsRoom: HTMLElement | undefined;
  /** What it says before the first press goes on taking its room, also once it says something shorter. */
  function keepRoom(): void {
    if (keepsRoom) return;
    let mine: HTMLElement | undefined;
    copyOn({ append: (one: HTMLElement) => void (mine = one) } as unknown as HTMLElement, "xpui-alert__room")({});
    part("words")!.append((keepsRoom = mine!));
  }
  const figure = part("count")?.querySelector<HTMLElement>(".xpui-rolling-number");
  const written = { title: title.textContent!, text: text?.textContent ?? "", ready: Number(figure?.textContent) };
  const number = figure && mountNumber(figure);

  let state: State;
  let before: HTMLElement | null = null; // what had the focus before it came in here
  let isHeld = false; // the focus was on its button, and waits on the alert while the button is away
  let said: HTMLElement | undefined;
  let pending: AlertWords = {}; // for the moment the words come back
  const timers = new Set<ReturnType<typeof setTimeout>>();

  function later(ms: number, run: () => void): ReturnType<typeof setTimeout> {
    const timer = setTimeout(() => {
      timers.delete(timer);
      run();
    }, ms);
    timers.add(timer);
    return timer;
  }

  // ---- what moves: its height, how far the colour has come, how far the mark has grown, and where the block stands
  /** In the panel's own pixels, from its edges: the block at the start and at the end of the strip, and where the words begin. */
  let block = { top: 0, right: 0, bottom: 0, left: 0, free: 0, words: 0 };
  let room = { full: 0, aim: 0, below: 0, own: 0 };
  let next: { readonly isThere: () => boolean; readonly then: () => void } | undefined;
  /** Every new act calls off what the one before still had in mind. */
  let acts = 0;

  const isRtl = (): boolean => root.ownerDocument.defaultView?.getComputedStyle(root).direction === "rtl";
  const from = (): Sides => ({ ...block, left: block.left + now.now.at * block.free, right: block.right + (1 - now.now.at) * block.free });
  const now = createSprings({ root, motion, signal }, { tall: 0, covered: 0, run: 0, at: shareOf(written.ready, of) }, ({ tall, covered, run, at }) => {
    if (root.hasAttribute("data-xpui-moving")) {
      const seen = room.full === 0 ? 1 : Math.min(1, tall / room.full);
      root.style.setProperty("--xpui-alert-tall", String(wholePixels(Math.max(0, tall))));
      root.style.setProperty("--xpui-alert-fades", String(Math.min(1, Math.max(0, tall / 6))));
      root.style.setProperty("--xpui-alert-below", String(room.own - room.below * (1 - seen)));
      if (tall === room.aim && tall > 0) free();
    }
    if (number) panel.style.setProperty("--xpui-alert-at", String(at));
    panel.style.setProperty("--xpui-alert-run", String(run));
    if (root.hasAttribute("data-xpui-cover")) {
      const its = from();
      for (const side of SIDES) panel.style.setProperty(`--xpui-alert-from-${side}`, String(its[side]));
      panel.style.setProperty("--xpui-alert-covered", String(covered));
    }
    if (next?.isThere()) {
      const { then } = next;
      next = undefined;
      then();
    }
    tidy();
  });
  /**
   * A height as the screen can show it, and less than half of its pixels away the one it goes to. A browser draws whole ones
   * in any case. Between two of them it would only bend the half circles at the ends another way in every frame.
   */
  function wholePixels(tall: number): number {
    const fine = root.ownerDocument.defaultView?.devicePixelRatio || 1;
    return Math.abs(tall - room.aim) * fine < 0.5 ? room.aim : Math.round(tall * fine) / fine;
  }
  /** How many pixels a share from 0 to 1 stands for, so that nothing ends with a jump. */
  const far = () => ({ covered: panel.offsetWidth, run: panel.offsetWidth, tall: 1 });
  /** Sends them off, and says what begins once they are near enough. They run out by themselves under it: nothing is ever set. */
  function go(targets: Parameters<typeof now.to>[0], spring: Parameters<typeof now.to>[1], isThere: () => boolean, then: () => void): void {
    next = { isThere, then };
    now.to(targets, spring, far());
    if (next?.then !== then || !isThere()) return;
    next = undefined; // it was there already, and nothing was drawn
    then();
    tidy();
  }
  /** In a moment, unless something else has begun since. */
  function once(run: () => void): void {
    const mine = ++acts;
    next = undefined;
    later(0, () => void (mine === acts && run()));
  }

  // ---- where things are, as they will be at rest, also in the middle of a movement
  function without<Seen>(attributes: readonly string[], look: () => Seen): Seen {
    const had = attributes.map((name) => [name, root.getAttribute(name)] as const);
    for (const [name] of had) root.removeAttribute(name);
    const seen = look();
    for (const [name, value] of had) if (value !== null) root.setAttribute(name, value);
    return seen;
  }
  function edges(of: HTMLElement): Sides {
    const all = panel.getBoundingClientRect();
    const its = of.getBoundingClientRect();
    const scale = all.width / panel.offsetWidth || 1;
    return { top: (its.top - all.top) / scale, right: (all.right - its.right) / scale, bottom: (all.bottom - its.bottom) / scale, left: (its.left - all.left) / scale };
  }
  function findBlock(atRest = false): void {
    const words = without(["data-xpui-moving"], () => edges(part("words")!).left);
    if (atRest) {
      const its = markAtRest();
      const free = without(["data-xpui-moving"], () => panel.offsetWidth - its.left - its.right - (panel.offsetHeight - its.top - its.bottom)); // the block is as wide as it is high
      block = { ...its, free: Math.max(0, free), words };
      return;
    }
    const at = now.now.at;
    const [body, its] = without(["data-xpui-moving"], () => [edges(part("body")!), edges(part("block")!)] as const);
    const free = its.left - body.left + (its.right - body.right);
    block = { ...its, left: its.left - at * free, right: its.right - (1 - at) * free, free, words };
  }

  // ---- its height, where it comes, goes, or needs another one
  function free(): void {
    root.removeAttribute("data-xpui-moving");
    for (const name of ["tall", "fades", "below"]) root.style.removeProperty(`--xpui-alert-${name}`);
  }
  const high = (): number => root.getBoundingClientRect().height / (panel.getBoundingClientRect().width / panel.offsetWidth || 1);
  const natural = (): number => without(["data-xpui-moving"], high);
  function hold(tall: number, full: number, aim = full): void {
    const isUnderWay = root.hasAttribute("data-xpui-moving");
    room = { full, aim, ...roomBelow(root, full) };
    root.setAttribute("data-xpui-moving", "");
    now.set({ tall: isUnderWay ? now.now.tall : tall });
  }
  /** Something in it is about to change. If it needs another height for that, it gets there softly. */
  function refit(change: () => void): void {
    const tall = high();
    change();
    const full = natural();
    const moves = root.hasAttribute("data-xpui-moving");
    if (Math.abs((moves ? room.aim : tall) - full) < 0.05) return;
    // only its own height is asked for. Taken out of the page for a moment, as `roomBelow` does, its words would be there at once
    if (moves) room = { ...room, full: room.full && full, aim: full };
    else {
      room = { full: 0, aim: full, below: 0, own: parseFloat(root.ownerDocument.defaultView!.getComputedStyle(root).marginBlockEnd) || 0 };
      root.setAttribute("data-xpui-moving", "fits"); // it is all there, and stays so
      now.set({ tall });
    }
    now.to({ tall: full }, springs.turn, far());
    if (now.now.tall === full) free();
  }

  // ---- two things grow out of the mark and go back into it: its colour, and at work its strip
  // "lands": near enough for the words, and on its way out under them. "under": the strip, below the colour that has taken it
  type Covers = "comes" | "on" | "goes" | "lands";
  type Runs = "opens" | "on" | "under" | "closes" | "lands";
  const covering = () => root.getAttribute("data-xpui-cover") as Covers | null;
  const running = () => root.getAttribute("data-xpui-run") as Runs | null;
  const covers = (how?: Covers): void => {
    if (how) return root.setAttribute("data-xpui-cover", how);
    for (const name of ["cover", "wears", "sweeps"]) root.removeAttribute(`data-xpui-${name}`);
  };
  /** The colour it has come in stays to its end, whatever the alert has to say by then. Done, it runs in from the side where one begins to read, and out again there. */
  function wear(isDone: boolean): void {
    root.setAttribute("data-xpui-wears", isDone ? "done" : "own");
    root.toggleAttribute("data-xpui-sweeps", isDone);
  }
  /** The strip is the work's, in the accent, until the last of it is back in the mark. What is ready goes back to the colour of its kind as soon as it closes. */
  function runs(how?: Runs): void {
    if (how) root.setAttribute("data-xpui-run", how);
    else root.removeAttribute("data-xpui-run");
    const isAtWork = how === "opens" || how === "on" || how === "under";
    for (const lit of isRed ? [mark, around, glow, ready] : []) {
      if (!lit) continue;
      if (isAtWork || (how && (lit === mark || lit === around))) lit.removeAttribute("data-xpui-accent");
      else lit.setAttribute("data-xpui-accent", "berry");
    }
  }
  const isAway = (): boolean => /comes|goes/.test(covering() ?? "") || /opens|closes/.test(running() ?? "");
  const isBusy = (): boolean => [covering(), running()].some((how) => how && how !== "lands");

  /** What was needed for a movement goes once that is exactly at its end, and not before. */
  function tidy(): void {
    if (covering() === "lands" && now.now.covered === 0) covers();
    if (running() === "lands" && now.now.run === 0) runs();
    if (running() === "under" && now.now.covered === 1) {
      runs();
      now.set({ run: 0 });
    }
  }
  /** Whether its button stands under the words, and so has a place of its own below all that moves. */
  function findAnswer(): void {
    const [wide, high] = without(["data-xpui-moving"], () => [panel.offsetWidth, panel.offsetHeight] as const);
    const foot = !answer ? 0 : without(["data-xpui-moving"], () => (answer.offsetTop >= message.offsetTop + message.offsetHeight ? answer.offsetTop + answer.offsetHeight - message.offsetTop - message.offsetHeight : 0));
    root.toggleAttribute("data-xpui-stacked", foot > 0);
    panel.style.setProperty("--xpui-alert-foot", `${foot}px`);
    panel.style.setProperty("--xpui-alert-broad", `${wide}px`);
    panel.style.setProperty("--xpui-alert-high", `${high}px`);
    panel.style.setProperty("--xpui-alert-words", String(without(["data-xpui-moving"], () => edges(part("words")!))[isRtl() ? "right" : "left"]));
  }
  /** The colour takes the whole surface, with these words on it. */
  function takeAll(words: AlertWords, then: () => void, isDone = root.getAttribute("data-xpui-wears") === "done"): void {
    findAnswer();
    if (!covering()) {
      findMark();
      findBlock(); // before it shows: without a way to go it would count as being at the edge already
    }
    wear(isDone);
    onCover(words);
    const isThere = covering() === "on"; // then only the words go
    covers("comes");
    once(() => {
      if (isThere) return then();
      findBlock();
      go({ covered: 1 }, springs.sheet, () => now.now.covered > 0.985, then);
    });
  }
  /** Where the mark stands at rest. Only the mark itself is asked to go there: a strip that is at work would begin its light anew. */
  function markAtRest(): Sides {
    mark.setAttribute("data-xpui-asked", "");
    const its = without(["data-xpui-moving"], () => edges(mark));
    mark.removeAttribute("data-xpui-asked");
    return its;
  }
  function findMark(): void {
    const its = markAtRest();
    for (const side of SIDES) panel.style.setProperty(`--xpui-alert-mark-${side}`, String(its[side]));
  }
  /** Everything goes back into the mark, and as soon as it is past them the words are there. */
  function goBack(): void {
    acts++;
    const back = (): void => {
      if (covering()) covers("goes");
      if (running()) runs("closes");
      refit(() => {
        unsettle();
        say();
      });
      if (running() === "closes") restingLabel?.({});
      findAnswer();
      findMark();
      findBlock(true);
      const sweeps = root.hasAttribute("data-xpui-sweeps");
      const isPast = (): boolean => {
        const { covered, run } = now.now;
        const wide = panel.offsetWidth;
        return (covered === 0 || (covered < 0.05 && (sweeps || wide - (1 - covered) * from().right <= block.words + 1))) && (run === 0 || run * wide < 12);
      };
      go({ covered: 0, run: 0 }, springs.sheet, isPast, () => {
        if (covering()) covers("lands");
        if (running()) runs("lands");
        refit(say);
        if (isHeld && root.ownerDocument.activeElement === root) act?.focus({ preventScroll: true });
        isHeld = false;
      });
    };
    back();
  }

  /** At work the mark is the whole alert, and the words stand on its block. */
  function grow(): void {
    keepRoom();
    findAnswer();
    findMark();
    restingLabel?.({});
    runs("opens");
    once(() => {
      go({ run: 1 }, springs.sheet, () => now.now.run > 0.985, () => {
        say();
        if (answer?.contains(root.ownerDocument.activeElement)) takeFocus();
        runs("on");
        fit();
      });
    });
  }
  /** Asked to work while its colour lies on it: the colour goes first. */
  function uncover(): void {
    covers("goes");
    once(() => {
      if (running() === "under") runs("on");
      refit(unsettle);
      findBlock();
      go({ covered: 0 }, springs.sheet, () => now.now.covered === 0, () => {
        covers();
        if (running() !== "on") return grow();
        say();
        fit();
      });
    });
  }
  /**
   * The words on the block have less width than beside it. Before anything is pressed it takes the height that the longest of
   * all it will say needs there, so that at work it never has to grow.
   */
  function keepWords(): void {
    if (signal.aborted || !panel.offsetWidth) return; // not in the page: it is asked again as soon as it is
    message.style.removeProperty("--xpui-alert-keeps");
    findAnswer();
    // The counted strip has its own row. The normal message grid reserves
    // space for all its labels, so the hidden block cannot size the alert.
    if (!probe) return;
    const measure = part("block")!.querySelector<HTMLElement>(".xpui-alert__probe")!;
    const rooms = [...part("words")!.querySelectorAll<HTMLElement>(":scope > .xpui-alert__room")];
    let most = 0;
    for (const words of [{}, ...rooms.map((one) => ({ title: one.children[0]?.textContent ?? undefined, text: one.children[1]?.textContent ?? undefined }))]) {
      probe(words);
      most = Math.max(most, measure.offsetHeight);
    }
    probe({});
    if (!most) return; // nothing is drawn
    const foot = parseFloat(panel.style.getPropertyValue("--xpui-alert-foot")) || 0;
    const [high, own] = without(["data-xpui-moving"], () => [panel.offsetHeight, message.offsetHeight] as const);
    const lacks = Math.ceil(most + 14 - (high - foot)); // the words on the block stand as high as the alert, less its button
    if (lacks > 0) message.style.setProperty("--xpui-alert-keeps", `${own + lacks}px`);
    findAnswer();
    findMiddle();
  }
  /** Words that are longer than all it was told it would say: if they need more height on the block, the alert gives it. */
  function fit(): void {
    if (number || running() !== "on") return;
    const copy = part("block")!.querySelector<HTMLElement>(".xpui-alert__copy")!;
    const lacks = [...copy.children].reduce((all, line) => all + (line as HTMLElement).offsetHeight, 14) - without(["data-xpui-moving"], () => copy.offsetHeight);
    if (lacks > 0) refit(() => message.style.setProperty("--xpui-alert-keeps", `${message.offsetHeight + lacks}px`));
  }
  /** The button goes, so the focus stays on the alert, which is read with the words it has now. */
  function takeFocus(): void {
    isHeld = true;
    root.tabIndex = -1;
    if (text) root.setAttribute("aria-describedby", ownId(text));
    root.focus({ preventScroll: true });
  }

  // ---- its words and its number
  function say(): void {
    if (pending.title !== undefined) title.textContent = pending.title;
    if (text && pending.text !== undefined) text.textContent = pending.text;
    pending = {};
    findMiddle();
  }
  /** Few words in a room for many: the mark goes to the middle with them, instead of to the top. */
  function findMiddle(): void {
    if (!root.querySelector(".xpui-alert__room") && !message.style.getPropertyValue("--xpui-alert-keeps")) return;
    root.toggleAttribute("data-xpui-roomy", without(["data-xpui-moving"], () => message.offsetHeight > 60 && title.offsetHeight + (text?.offsetHeight ?? 0) <= 60));
  }
  /** Words that are on their way out take the new ones along. Otherwise they change at once. */
  function tell(words: AlertWords): void {
    pending = { ...pending, ...words };
    if (number && words.ready !== undefined && Number.isFinite(words.ready)) {
      const whole = Math.round(Math.min(of, Math.max(0, words.ready)));
      number.set(whole);
      now.to({ at: shareOf(whole, of) }, springs.turn);
    }
    if (state === "working") onBlock(pending);
    if (covering() === "comes" && state !== "working") onCover(pending);
    if (isAway()) return;
    refit(say);
    fit();
  }
  const wording = (words: AlertWords): string =>
    [words.title ?? title.textContent!, text ? (words.text ?? text.textContent!) : ""].filter(Boolean).map((one) => (/[.!?]$/.test(one) ? one : `${one}.`)).join(" ");

  const unsettle = (): void => root.removeAttribute("data-xpui-settled");
  function turn(to: State): void {
    state = to;
    if (to) root.setAttribute("data-xpui-state", to);
    else root.removeAttribute("data-xpui-state");
  }

  let run: AbortController | undefined;
  /** From here on nothing that began before has a say. */
  function callOff(): void {
    run?.abort();
    run = undefined;
  }
  function start(words: AlertWords = {}): AlertRun {
    callOff();
    const mine = new AbortController();
    const { signal: its } = mine;
    if (signal.aborted) mine.abort();
    else {
      run = mine;
      const wasAway = root.hasAttribute("hidden");
      if (wasAway) {
        calm();
        unsettle();
        root.removeAttribute("hidden");
        keepWords();
      }
      root.removeAttribute("inert");
      isClosing = false;
      stay();
      turn("working");
      if (wasAway || root.getAttribute("data-xpui-moving") === "") openRoom();
      if (covering()) uncover();
      else if (running() !== "opens" && running() !== "on") grow();
      tell(words);
    }
    const end = (way: (words: AlertWords) => void) => (last: AlertWords = {}): void => {
      if (its.aborted) return;
      callOff();
      way(last);
    };
    return { step: (next) => void (its.aborted || tell(next)), done: end(done), fail: end(fail), signal: its };
  }

  function fail(words: AlertWords): void {
    announce(root, wording(words));
    turn(undefined);
    tell(words);
    goBack();
  }

  /** It is settled, and nothing is left to press. */
  function done(words: AlertWords): void {
    const hadFocus = answer?.contains(root.ownerDocument.activeElement) ?? false;
    if (!hadFocus) announce(root, wording(words));
    turn("done");
    takeAll({ ...pending, ...words }, () => {
      refit(() => {
        say();
        if (running()) runs("under");
        root.setAttribute("data-xpui-settled", "");
        covers("on");
      });
      if (hadFocus) takeFocus();
      findAnswer(); // longer words may have made it taller
      findMark(); // where the sign stands from now on
      isPointed = false;
      leave();
    }, true);
    tell({ ...words, ...(number && { ready: of }) });
  }

  // ---- closing by itself. Not while someone points at it or is on it with the keyboard
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isPointed = false;
  const isSettled = (): boolean => state === "done" && root.hasAttribute("data-xpui-settled");
  const isRead = (): boolean => isPointed || root.matches(":focus-visible");
  function stay(): void {
    if (timer) timers.delete(timer);
    clearTimeout(timer);
    timer = undefined;
  }
  function leave(): void {
    stay();
    if (isSettled() && !isClosing && options.closesMs > 0 && !isRead()) timer = later(options.closesMs, close);
  }
  let lies = "";
  // a pointer that has been lying there since its press is not pointing. A browser sends a move for it too, when what is under it changes
  root.addEventListener("pointermove", ({ pointerType, screenX, screenY }) => {
    const at = `${screenX} ${screenY}`;
    if (pointerType !== "mouse" || at === lies) return;
    lies = at;
    isPointed = true;
    stay();
  }, { signal });
  root.addEventListener("pointerleave", () => {
    isPointed = false;
    leave();
  }, { signal });
  root.addEventListener("focusout", leave, { signal });
  root.addEventListener("focusin", ({ relatedTarget }) => {
    if (relatedTarget && !root.contains(relatedTarget as Node)) before = relatedTarget as HTMLElement;
    if (isRead()) stay();
  }, { signal });
  root.addEventListener("keydown", (key) => {
    if (key.key !== "Escape" || !isSettled()) return;
    key.stopPropagation();
    key.preventDefault();
    close();
  }, { signal });

  // ---- it comes and goes
  function hush(): void {
    said?.remove();
    said = undefined;
  }
  /** What can't wait is said at once, by a `role="alert"` that comes with its words. */
  function sayNow(words: string): void {
    hush();
    const line = root.ownerDocument.createElement("p");
    line.className = "xpui-alert__said";
    line.setAttribute("role", "alert");
    line.textContent = words;
    root.append(line);
    said = line;
    later(SAID_MS, () => void (said === line && hush()));
  }

  let isClosing = false;
  /** Its room opens softly in the page, or opens again if it was about to close. */
  function openRoom(): void {
    const full = natural();
    hold(0, full);
    now.to({ tall: full }, springs.settle, far());
    if (now.now.tall === full) free();
  }
  /** It comes as one block of its colour, and what is below makes room. Then the colour goes into the mark. */
  function show(words: AlertWords = {}): void {
    callOff();
    acts++; // what it was about to do when it was called back
    root.removeAttribute("inert");
    const wasAway = root.hasAttribute("hidden");
    const wasClosing = isClosing;
    if (wasAway) calm();
    isClosing = false;
    stay();
    pending = { ...pending, ...words };
    root.removeAttribute("hidden");
    if (wasAway || (wasClosing && root.hasAttribute("data-xpui-moving"))) {
      turn(undefined);
      unsettle();
      if (wasAway) {
        keepsRoom?.remove();
        keepsRoom = undefined;
        say();
        wear(false);
        keepWords();
      }
      onCover(pending);
      findAnswer();
      findMark();
      findBlock(true);
      const full = natural();
      hold(0, full);
      covers("comes");
      if (wasAway) now.set({ covered: 1 });
      go({ tall: full }, springs.settle, () => now.now.tall > full * 0.94, goBack);
    } else {
      turn(undefined);
      if (covering() || running()) goBack();
    }
    tell(words);
    const tone = root.getAttribute("data-xpui-tone");
    if (tone === "notice" || tone === "done") announce(root, wording(words));
    else sayNow(wording(words));
  }

  function close(): void {
    if (root.hasAttribute("hidden") || isClosing) return;
    callOff();
    isClosing = true;
    stay();
    hush();
    if (root.contains(root.ownerDocument.activeElement)) moveOn(root, before);
    root.setAttribute("inert", ""); // on its way out it takes no focus from what closes beside it
    takeAll({}, () => {
      hold(high(), natural(), 0);
      go({ tall: 0 }, springs.sheet, () => now.now.tall === 0, () => {
        root.setAttribute("hidden", "");
        calm();
        root.dispatchEvent(new CustomEvent(events.close, { bubbles: true }));
      });
    });
  }

  /** Whatever was on its way is called off, and it stands as at rest. */
  function calm(): void {
    acts++;
    next = undefined;
    isClosing = false;
    stay();
    covers();
    runs();
    root.removeAttribute("inert");
    free();
    now.set({ tall: 0, covered: 0, run: 0 });
    say();
    keepWords();
  }
  function still(): void {
    callOff();
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    hush();
    calm();
    keepsRoom?.remove();
    keepsRoom = undefined;
    root.removeAttribute("data-xpui-stacked");
    now.set({ at: shareOf(written.ready, of) });
    number?.set(written.ready);
    title.textContent = written.title;
    if (text) text.textContent = written.text;
    keepWords();
  }

  // the window gets another width while it is at work: the strip and the colour are told anew where everything stands
  const View = root.ownerDocument.defaultView;
  if (View?.ResizeObserver) {
    let wide = panel.offsetWidth;
    let asked = 0;
    // in the next frame: a height it takes for its new width would otherwise be seen by the watcher while it is still telling
    const look = (): void => {
      asked = 0;
      if (signal.aborted || panel.offsetWidth === wide || panel.offsetWidth === 0) return;
      wide = panel.offsetWidth;
      keepWords();
      if (!covering() && !running()) return;
      findAnswer();
      findMark();
      findBlock(/goes|closes/.test(`${covering()} ${running()}`));
      fit();
    };
    const watcher = new View.ResizeObserver(() => void (asked ||= View.requestAnimationFrame(look)));
    watcher.observe(panel);
    signal.addEventListener("abort", () => {
      watcher.disconnect();
      if (asked) View.cancelAnimationFrame(asked);
    });
  }

  keepWords();
  findMiddle();
  root.ownerDocument.fonts?.ready.then(() => void (signal.aborted || covering() || running() || keepWords()));

  const wasHidden = root.hasAttribute("hidden");
  function reset(): void {
    still();
    turn(undefined);
    unsettle();
    root.toggleAttribute("hidden", wasHidden);
  }

  act?.addEventListener("click", () => void (state || isBusy() || root.dispatchEvent(new CustomEvent(events.act, { bubbles: true }))), { signal });

  prepareAnnounce({ root, signal });
  signal.addEventListener("abort", () => {
    still();
    number?.destroy();
    button?.destroy();
  });

  /** Work often outlives what it was started from. */
  const whileMounted =
    <Given extends unknown[]>(call: (...given: Given) => void) =>
    (...given: Given): void => void (signal.aborted || call(...given));

  return {
    /** The work has begun: the mark grows over the whole alert, until the work that this gives back is `done` or has to `fail`. */
    start,
    /** Opens its room in the page and reads it out at once. The focus stays where it is. */
    show: whileMounted(show),
    /** Gives its room back to the page. */
    close: whileMounted(close),
    /** As it was mounted. */
    reset: whileMounted(reset),
  };
});
