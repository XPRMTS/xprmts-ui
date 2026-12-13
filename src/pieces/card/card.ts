import { announce, prepareAnnounce } from "../../behaviours/announce.ts";
import { putBack } from "../../behaviours/attributes.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { pointIn } from "../../behaviours/point.ts";
import { onTouch, type Point } from "../../behaviours/touch.ts";
import { createMount, isByKey } from "../../core/runtime/index.ts";
import { springs, times } from "../../tokens/motion.ts";
import { mount as mountButton } from "../button/button.ts";
import { mountButtons } from "../button/inside.ts";
import { mount as mountCopy } from "../copy-button/copy-button.ts";
import { drawLine, readLine } from "./line.ts";

export const defaults = {};

/** What it tells the page, on its root: its main action was pressed, or the one that takes it back. */
export const events = { act: "xpui-card-act", undo: "xpui-card-undo" } as const;

/** What stands on the card once it is kept. What is left out stays as it was written. */
export interface CardWords {
  readonly kept?: string;
  readonly text?: string;
}

/** One piece of work, from its start to its end. Once something else has begun on the card, it has no say any more. */
export interface CardRun {
  /** How much of it is done, from 0 to 1. Without it the button only shows that work is under way. */
  step(share: number): void;
  /** It worked: the button's colour takes the card, and what matters now stands on it. It stays until someone takes it back. */
  done(words?: CardWords): void;
  /** It did not. The sentence stands where the text was, and the button offers to try again. */
  fail(why?: string): void;
  /** Aborted as soon as it has no say any more: give it to your own work. */
  readonly signal: AbortSignal;
}

/** How far each edge of the colour is from the same edge of the card, in the card's own pixels. */
const SIDES = ["top", "right", "bottom", "left"] as const;
type Sides = Readonly<Record<(typeof SIDES)[number], number>>;

/** The button is all but filled with its colour by then, and the same colour comes over it. */
const FILLS_MS = times.tint;
/** As far as this the line has left the room of the words, and they may come. */
const READABLE = 0.65;
/** As wide as the button's blue end at rest. */
const END_PX = 7;
/** A pointer that went further than this while it was down has marked text. */
const MARKS_PX = 4;
/** So close to the button the colour has left the words above it. */
const CLEAR_PX = 12;
/** Past the edges of the card, further than any corner it can have: so it is always the card that cuts the colour. */
const PAST: Sides = { top: -40, right: -40, bottom: -40, left: -40 };

/**
 * A card whose picture is one line. Where someone uses it, the line is pulled straight and its stops are read: on a link card
 * while it is pointed at, on one with an action once that is done. Then the button's colour takes the whole card, and "Undo"
 * lets both run back, the colour into the blue end of the button.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const part = (name: string): HTMLElement | null => root.querySelector(`.xpui-card__${name}`);
  const panel = part("panel")!;
  const now = part("now")!;
  const then = part("then");
  const act = part("act");
  const undoes = part("undo");
  const link = part("link");
  const why = part("why");
  const kept = part("is");
  const after = then?.querySelector<HTMLElement>(".xpui-card__text") ?? null;
  const written = [why, kept, after].map((on) => [on, on?.textContent ?? ""] as const);
  const wasKept = act !== null && root.getAttribute("data-xpui-state") === "kept";

  /** Both sides have the same line, so that it changes its colour where the edge passes. */
  const drawing = root.querySelector(".xpui-card__line");
  const line = drawing && readLine(drawing.getAttribute("data-xpui-points") ?? "", drawing.hasAttribute("data-xpui-corners"));
  const ways = [...root.querySelectorAll(".xpui-card__way")];
  const dots = [...root.querySelectorAll(".xpui-card__dots, .xpui-card__holes")];

  putBack(signal, [
    [root, "data-xpui-state", "data-xpui-readable", "data-xpui-near", "data-xpui-held"],
    [now, "inert"], [then, "inert", "style"],
    ...[...ways, ...dots].map((on) => [on, "d"] as const),
  ]);

  const button = act && mountButton(act);
  for (const copy of now.querySelectorAll<HTMLElement>(".xpui-copy-button")) signal.addEventListener("abort", mountCopy(copy).destroy);
  mountButtons(root, signal);

  // ---- what moves: the edges of the colour, and how straight the line is
  /** Where the line is pulled from, as a share of the width. It changes only while the line lies as it was drawn. */
  let from = 0;
  let next: (() => void) | undefined;
  const at = createSprings({ root, motion, signal }, { ...PAST, open: wasKept ? 1 : 0 }, ({ open, ...sides }) => {
    for (const [side, px] of Object.entries(sides)) then?.style.setProperty(`--xpui-card-${side}`, String(px));
    if (line) {
      const { way, stops } = drawLine(line, open, from);
      for (const on of ways) on.setAttribute("d", way);
      for (const on of dots) on.setAttribute("d", stops);
    }
    next?.();
  });
  function flag(name: "readable" | "near" | "held", on: boolean): void {
    const its = `data-xpui-${name}`;
    if (on === root.hasAttribute(its)) return;
    if (on) root.setAttribute(its, "");
    else root.removeAttribute(its);
  }

  const timers = new Set<ReturnType<typeof setTimeout>>();
  /** Every new act calls off what the one before still had in mind. */
  let acts = 0;
  function callOffMoves(): void {
    acts++;
    next = undefined;
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
  }
  /** One thing after the other: what is there leaves, then `run`. */
  function later(ms: number, run: () => void): void {
    const mine = acts;
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (mine === acts) run();
    }, motion.reduced ? 0 : ms);
    timers.add(timer);
  }
  /** Sends them off, `ahead` faster than the others. `watch` is asked on every frame, until something else begins. */
  function go({ open, ...sides }: Partial<Sides> & { readonly open: number }, watch: () => void, ahead: Partial<Sides> = {}): void {
    const px = { top: 1, right: 1, bottom: 1, left: 1 };
    next = watch;
    at.to(sides, springs.sheet, px);
    at.to(ahead, springs.track, px);
    at.to({ open }, springs.sheet, { open: panel.offsetWidth }); // one of its points may go all this way
    if (next === watch) watch(); // it may be there already
  }

  // ---- the state, and who can be reached in it
  type State = "working" | "failed" | "filled" | "covers" | "kept" | "returns" | "clears" | undefined;
  let state: State = wasKept ? "kept" : undefined;
  /** It is kept, or on its way there. */
  let isKept = wasKept;
  function turn(to: State): void {
    state = to;
    if (to) root.setAttribute("data-xpui-state", to);
    else root.removeAttribute("data-xpui-state");
  }
  const hasFocus = (on: HTMLElement | null): boolean => on?.contains(root.ownerDocument.activeElement) ?? false;
  /** One side can be reached at a time, and the focus goes along. */
  function reachable(side: HTMLElement, its: HTMLElement | null): void {
    const other = side === now ? then : now;
    const goesAlong = hasFocus(other);
    side.removeAttribute("inert");
    if (goesAlong) its?.focus({ preventScroll: true });
    other?.setAttribute("inert", "");
  }

  // ---- the colour comes out of the button, and goes back into its blue end
  function sidesOf(on: HTMLElement): Sides {
    const all = panel.getBoundingClientRect();
    const its = on.getBoundingClientRect();
    const scale = all.width / panel.offsetWidth || 1;
    return { top: (its.top - all.top) / scale, right: (all.right - its.right) / scale, bottom: (all.bottom - its.bottom) / scale, left: (its.left - all.left) / scale };
  }
  const styleOf = (on: HTMLElement): CSSStyleDeclaration => root.ownerDocument.defaultView!.getComputedStyle(on);
  const isFromRight = (): boolean => styleOf(root).direction === "rtl";
  /** Where the button has its blue end. */
  const endSide = (): "left" | "right" => (isFromRight() ? "left" : "right");
  /** The blue end itself, so that at the last moment the colour lies on its own. */
  function endOf(on: HTMLElement): Sides {
    const sides = sidesOf(on);
    const end = endSide();
    return { ...sides, [end === "left" ? "right" : "left"]: panel.offsetWidth - sides[end] - END_PX };
  }

  function say({ kept: is, text }: CardWords = {}): void {
    if (kept && is !== undefined) kept.textContent = is;
    if (after && text !== undefined) after.textContent = text;
  }
  /** Its words leave, the colour lies on the button, and from there it grows past the edges of the card. */
  function cover(waits: number): void {
    if (!act || isKept) return;
    isKept = true;
    callOffMoves();
    const turnsRound = state === "returns" || state === "clears";
    if (!turnsRound) turn("filled");
    later(turnsRound ? 0 : waits, () => {
      if (!turnsRound) {
        at.set(sidesOf(act));
        from = shareAcross(act);
      }
      turn("covers");
      later(turnsRound ? 0 : times.press, () => {
        go({ ...PAST, open: 1 }, () => {
          if (at.now.open > READABLE) flag("readable", true);
          if (at.now.open < 1 || SIDES.some((side) => at.now[side] !== PAST[side])) return;
          next = undefined;
          turn("kept");
          reachable(then!, undoes);
          button!.reset();
        });
      });
    });
  }
  function uncover(): void {
    if (!act || !isKept) return;
    isKept = false;
    callOffMoves();
    button!.reset();
    reachable(now, act);
    if (state === "filled") return calm(); // nothing has moved yet
    const end = endOf(act);
    flag("readable", false);
    turn("returns");
    later(times.press, () => {
      const isThere = (): boolean => at.now.open === 0 && SIDES.every((side) => at.now[side] === end[side]);
      // it falls into the button first, and from there runs into the blue end
      const far = endSide() === "left" ? "right" : "left";
      const { [far]: last, ...ahead } = end;
      go({ [far]: last, open: 0 }, () => {
        if (end.top - at.now.top < CLEAR_PX && state === "returns") turn("clears");
        if (!isThere()) return;
        next = undefined;
        turn(undefined);
      }, ahead);
    });
  }
  /** The middle of something in it, as a share of the card's width. The line is written from the side where one begins to read. */
  function shareAcross(on: HTMLElement | Point): number {
    const all = panel.getBoundingClientRect();
    const its = "clientX" in on ? on.clientX : on.getBoundingClientRect().left + on.getBoundingClientRect().width / 2;
    const share = all.width > 0 ? Math.min(1, Math.max(0, (its - all.left) / all.width)) : 0;
    return isFromRight() ? 1 - share : share;
  }

  // ---- a link card: the line is straight for as long as someone is there
  let isNear = false;
  function near(on: boolean, share?: number): void {
    if (!link || isNear === on) return;
    isNear = on;
    flag("near", on);
    callOffMoves();
    if (on) {
      if (at.now.open === 0 && share !== undefined) from = share;
      return go({ open: 1 }, () => void (at.now.open > READABLE && flag("readable", true)));
    }
    const couldBeRead = root.hasAttribute("data-xpui-readable");
    flag("readable", false);
    later(couldBeRead ? times.press : 0, () => go({ open: 0 }, () => {}));
  }
  if (link) {
    /** Where the pointer last came in or went down: only where the line is pulled from. */
    let last: Point | undefined;
    /** Where the press went down, and nothing else: it says how far the pointer went before it came up. */
    let down: Point | undefined;
    let isOver = false;
    let isHeld = false;
    const settle = (): void => near(isOver || isHeld || isByKey(link), last && shareAcross(last));
    for (const type of ["pointerenter", "pointerdown"] as const) root.addEventListener(type, (event) => void (last = event), { signal, capture: true });
    root.addEventListener("pointerdown", (event) => void (down = { clientX: event.clientX, clientY: event.clientY }), { signal, capture: true });
    onTouch(root, signal, {
      near(on) {
        isOver = on;
        settle();
      },
      press() {
        isHeld = true;
        flag("held", true);
        settle();
      },
      release() {
        isHeld = false;
        flag("held", false);
        settle();
      },
    });
    for (const type of ["focusin", "focusout"] as const) root.addEventListener(type, () => queueMicrotask(() => void (signal.aborted || settle())), { signal });

    const view = root.ownerDocument.defaultView!;
    /** How far apart two points are, in the card's own pixels. */
    const distance = (a: Point, b: Point): number => {
      const [one, two] = [pointIn(root, a), pointIn(root, b)];
      return Math.hypot(one.x - two.x, one.y - two.y);
    };
    root.addEventListener("click", (press) => {
      const marked = view.getSelection?.();
      const hasMoved = press.detail > 0 && down !== undefined && distance(press, down) > MARKS_PX;
      if (hasMoved && marked && !marked.isCollapsed && marked.containsNode(root, true)) return press.preventDefault(); // text was marked, and that is all
      if (press.detail > 1) return press.preventDefault(); // a double or triple click marks a word or a line
      if (press.defaultPrevented || press.button > 0 || (press.target as Element).closest("a")) return;
      // the text lies above the link, so that it can be marked. With Ctrl or Shift it does what a link does with them
      link.dispatchEvent(new MouseEvent("click", press));
    }, { signal });
  }

  // ---- its actions
  let run: AbortController | undefined;
  /** From here on nothing that began before has a say. */
  function callOff(): void {
    run?.abort();
    run = undefined;
  }
  function start(): CardRun {
    callOff();
    const mine = new AbortController();
    const { signal: its } = mine;
    if (signal.aborted || !button) mine.abort();
    else {
      run = mine;
      if (state && state !== "failed" && state !== "working") calm();
      turn("working");
      button.setWorking(true);
    }
    const end = <Given>(way: (given?: Given) => void) => (given?: Given): void => {
      if (its.aborted) return;
      callOff();
      way(given);
    };
    return {
      step: (share) => void (its.aborted || button!.setWorking(true, share)),
      done: end<CardWords>((words) => {
        say(words);
        announce(root, [kept, after].flatMap((on) => (on?.textContent ? [on.textContent.replace(/[^.!?]$/, "$&.")] : [])).join(" "));
        button!.done();
        cover(FILLS_MS);
      }),
      fail: end<string>((reason) => {
        if (why && reason !== undefined) why.textContent = reason;
        announce(root, why?.textContent ?? "");
        button!.fail();
        turn("failed");
      }),
      signal: its,
    };
  }

  /** Whatever was on its way is called off, and it stands as at rest. */
  function calm(): void {
    callOffMoves();
    isNear = isKept = false;
    for (const name of ["readable", "near", "held"] as const) flag(name, false);
    turn(undefined);
    if (then) reachable(now, act);
    at.set({ open: 0 });
    button?.reset();
  }
  function reset(): void {
    callOff();
    for (const [on, text] of written) if (on) on.textContent = text;
    calm();
    if (!wasKept) return;
    isKept = true;
    at.set({ ...PAST, open: 1 });
    turn("kept");
    flag("readable", true);
    reachable(then!, undoes);
  }

  // a key that is held down answers nothing: what has the focus by now is not pressed by it
  root.addEventListener("keydown", (key) => {
    if (key.repeat && (key.key === "Enter" || key.key === " ") && (key.target as Element).closest("button")) key.preventDefault();
  }, { signal });
  act?.addEventListener("click", () => void ((state === undefined || state === "failed") && root.dispatchEvent(new CustomEvent(events.act, { bubbles: true }))), { signal });
  undoes?.addEventListener("click", () => {
    if (state !== "kept") return;
    uncover();
    root.dispatchEvent(new CustomEvent(events.undo, { bubbles: true }));
  }, { signal });

  if (wasKept) flag("readable", true);
  prepareAnnounce({ root, signal });
  signal.addEventListener("abort", () => {
    callOff();
    callOffMoves();
    for (const [on, text] of written) if (on) on.textContent = text;
    button?.destroy();
  });

  /** Work often outlives the card it was started from. */
  const whileMounted =
    <Given extends unknown[]>(call: (...given: Given) => void) =>
    (...given: Given): void => void (signal.aborted || call(...given));

  return {
    /** The work has begun, and nothing more can be pressed until the run that this gives back is `done` or has to `fail`. */
    start,
    /** It is kept, without work before it: also where a server would not take it back. Nothing is read out. */
    keep: whileMounted((words?: CardWords) => {
      callOff();
      say(words);
      cover(0);
    }),
    /** It is no longer kept, as after "Undo". */
    undo: whileMounted(() => {
      callOff();
      uncover();
    }),
    /** A link card as under a pointer this far along its width, from 0 to 1, or no longer. A real pointer needs nothing of this. */
    point: whileMounted((along: number | false = 0.5) => near(along !== false, along === false ? undefined : along)),
    /** As it was mounted, at once. */
    reset: whileMounted(reset),
  };
});
