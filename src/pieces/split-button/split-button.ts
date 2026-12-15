import { ownId, putBack } from "../../behaviours/attributes.ts";
import { createLayer } from "../../behaviours/dismiss.ts";
import { ADRIFT, createFloating } from "../../behaviours/floating.ts";
import { pointIn } from "../../behaviours/point.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { FINGER_MS, onTouch, type Point } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { defineSpring } from "../../core/spring.ts";
import { springs } from "../../tokens/motion.ts";
import { mount as mountButton } from "../button/button.ts";

export const defaults = {
  /** Milliseconds that "Saved" stays. */
  holdMs: 1150,
};

/** What it tells the page, on its root: `{ value }`. From the button and from the other ways. */
export const events = { act: "xpui-split-button-act" } as const;

/** How much the other ways stand apart from what the button does now, in px. */
const APART = 6;
/** How far the colour looks out of the line, in px, to the side that is pointed at or pressed. As the slice of our button does. */
const PEEK = { rest: 0, near: 5, pressed: 9 } as const;
/** From one word to the one behind it, in px, where they have one line. */
const PITCH = 28;
/** Work that is over within this keeps the colour under the word. Longer work goes into the line, which breathes. */
const PATIENCE_MS = 1000;
/** A finger that rests this long on the right part opens it, and can slide to a way. */
const HOLD_MS = 160;
/** A press that moves further than this many px slides. */
const SLOP = 6;
/** While the block closes round the chosen row, its colour stands at least this far from the block's edge, in px, or right at it. */
const CLEAR = 4;
/** The line ends this far from the block's edges, in px. */
const END = 10;
/** Letters typed this close together are one word. */
const WORD_MS = 600;

/** The block opens, and closes round what is chosen. */
const opening = defineSpring(560, 1);
/** The colour grows out of the line and goes into it as button.ts moves its slice: it is the same one. */
const growing = defineSpring(484, 1);
const closing = defineSpring(324, 1);

/** The arrow, bent downwards at 1 and upwards at -1: drawn, so its line is a whole line all the way. */
const arrow = (bend: number): string => `M2 ${4 - 2 * bend} 6 ${4 + 2 * bend} 10 ${4 - 2 * bend}`;

/**
 * One block with a line in it. Its right part opens it: the block itself gets taller, and the line with it, with the other ways
 * to the left and the same part to the right. What is pointed at gets the colour, out of the line. What is chosen is done, and
 * the block closes round it: that row is the button from then on, with the colour still under it, until it says that it is
 * done. While one is under way no other can be chosen.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const find = (name: string): HTMLElement => root.querySelector<HTMLElement>(`.xpui-split-button__${name}`)!;
  const [body, surface, main, more, list, word, said] = ["body", "surface", "main", "more", "list", "word", "said"].map(find) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  const page = root.ownerDocument;
  const actions = [...root.querySelectorAll<HTMLElement>(".xpui-split-button__action")].map((one) => ({
    value: one.getAttribute("data-xpui-value")!,
    label: one.textContent ?? "",
    done: one.getAttribute("data-xpui-done") ?? "",
  }));
  type Action = (typeof actions)[number];
  const written = [...list.children] as HTMLElement[];

  putBack(signal, [[list, "id"], [more, "aria-controls", "aria-expanded"]]);
  more.setAttribute("aria-controls", ownId(list));
  const button = mountButton(main, { holdMs: options.holdMs });

  let now = actions.find(({ label }) => label === word.textContent) ?? actions[0]!;

  // the colour, and in it the words once more in its own ink: they change where its edge is, as on the button's slice
  const plate = page.createElement("span");
  const copy = page.createElement("span");
  plate.className = "xpui-split-button__plate";
  copy.className = "xpui-split-button__copy";
  plate.setAttribute("aria-hidden", "true");
  plate.append(copy);
  list.append(plate);
  const sign = more.querySelector(".xpui-split-button__sign path")!;

  let isOpen = false;
  let side: "below" | "above" = "below";
  let row = 0; // how high the button is, and each way
  let width = 0;
  let near: number | undefined; // the place of the one that is pointed at. 0 is the button
  let start: number | undefined; // the place of the chosen one, while the block closes round it
  let busy = false; // what the button does now is under way
  const later: (() => void)[] = []; // what the page said meanwhile
  let patience: ReturnType<typeof setTimeout> | undefined;

  const ways = (): HTMLElement[] => [...list.querySelectorAll<HTMLElement>(".xpui-split-button__way")];
  /** The ways by their distance from the button: the nearest first. Opened upwards, that is the last one. */
  const order = (): HTMLElement[] => (side === "below" ? ways() : ways().reverse());
  const count = (): number => written.length;
  /** Where a place is in the list, from its top, in px. */
  const topOf = (at: number): number => (side === "below" ? wayTo(at) : wayTo(count()) - wayTo(at));
  /** How far a place is from the button. */
  const wayTo = (at: number): number => at * row + (at > 0 ? whole(APART) : 0);
  const px = (name: string, value: number): void => root.style.setProperty(`--xpui-split-button-${name}`, `${value}px`);

  // ---- how it is drawn: everything from a few numbers, so it can turn round anywhere ----

  const line = createSprings({ root, motion, signal }, { full: 0, done: 0, peek: 0, aside: 0 }, ({ full, done, peek, aside }) => {
    if (done === 1) return line.set({ full: 0, done: 0 }); // the button's own colour is as large by now, so nothing is seen of it
    root.style.setProperty("--xpui-split-button-full", String(full));
    px("peek", peek);
    px("aside-peek", aside);
    root.style.setProperty("--xpui-split-button-lit", String(Math.min(1, Math.max(peek, aside))));
    root.style.setProperty("--xpui-split-button-aside-lit", String(Math.min(1, Math.max(0, aside))));
  });

  /** The words turn like a drum: 0 is what the button does, 1 is how it went, 2 is what it does again. Always the same way round. */
  const drum = createSprings({ root, motion, signal }, { turn: 0 }, ({ turn }) => {
    if (turn === 2) return drum.set({ turn: 0 });
    root.style.setProperty("--xpui-split-button-word-at", String(turn > 1 ? 2 - turn : -turn));
    root.style.setProperty("--xpui-split-button-result-at", String(1 - turn));
    main.toggleAttribute("data-xpui-turns", turn !== 0 && turn !== 1);
    if (turn === 0) main.removeAttribute("data-xpui-says");
  });
  let isOver = false; // a mouse is on it, and stays there while the button works
  main.addEventListener("pointerenter", ({ pointerType }) => void (isOver = pointerType !== "touch"), { signal });
  main.addEventListener("pointerleave", () => void (isOver = false), { signal });
  let back: ReturnType<typeof setTimeout> | undefined;
  function turnTo(result: "done" | "failed" | undefined): void {
    clearTimeout(back);
    if (result !== "done" && !busy) line.to({ peek: isOver ? PEEK.near : PEEK.rest }, springs.touch, { peek: 1 });
    const pitch = Math.max(PITCH, 10 + tallest());
    px("pitch", pitch);
    if (result) {
      if (main.getAttribute("data-xpui-says") !== result) drum.set({ turn: 0 });
      main.setAttribute("data-xpui-says", result);
      if (drum.now.turn !== 1) main.setAttribute("data-xpui-turns", "");
      drum.to({ turn: 1 }, springs.turn, { turn: pitch });
      if (result === "done") back = setTimeout(turnTo, Math.max(0, options.holdMs), undefined);
    } else if (drum.now.turn > 0) drum.to({ turn: 2 }, springs.turn, { turn: pitch });
  }
  const tallest = (): number => Math.max(...[...root.querySelectorAll<HTMLElement>(".xpui-split-button__sizer > *")].map((one) => one.offsetHeight));

  /** On whole pixels of the screen, counted from the button: its edge and its words arrive together, and none of them a moment later. */
  const whole = (value: number): number => Math.round(value * (page.defaultView!.devicePixelRatio || 1)) / (page.defaultView!.devicePixelRatio || 1);

  const flush = (gap: number): number => (gap < CLEAR ? 0 : gap);

  const move = createSprings({ root, motion, signal }, { open: 0, grow: 0, at: 0, run: 0 }, ({ open, grow, at, run }) => {
    if (!body.hasAttribute("data-xpui-at")) return;
    const left = start === undefined ? 0 : whole(wayTo(start) * (1 - run)); // how far the chosen one still has to go
    const tall = row + Math.max(whole(open * wayTo(count())), left);
    surface.style.height = `${tall}px`;
    root.style.setProperty("--xpui-split-button-open", String(open));
    sign.setAttribute("d", arrow(1 - 2 * open));

    // all the words are one strip. It runs through the block until the chosen one is in the button's place, and the block's edges cut it
    px("shift", start === undefined ? 0 : (side === "below" ? -1 : 1) * (wayTo(start) - left));
    // the line is as long as the block is high. What is left of it beyond the chosen row goes first
    const beyond = start === undefined ? 0 : Math.max(0, tall - row - left) * Math.min(1, run * 3);
    px("more-line", tall - row - beyond);

    surface.toggleAttribute("data-xpui-rounds", start !== undefined);
    plate.style.height = "";
    let front = (1 - grow) * width; // how far its front is from the block's edge
    let top = at;
    if (start !== undefined) {
      // The block paints the colour itself now, so the two have one edge. Each side is clearly inside the block, or at its edge
      front = flush(whole(front));
      const strip = side === "below" ? left - wayTo(start) : tall - row - wayTo(count()) + wayTo(start) - left; // where the list is, seen from the block
      const from = flush(whole(at + strip));
      const below = flush(whole(tall - at - strip - row));
      const to = below === 0 ? tall + 1 : tall - below; // at its edge, nothing can be left over by rounding
      px("front", front);
      px("from", from);
      px("to", to);
      px("line-from", END + (side === "below" ? 0 : beyond));
      px("line-to", tall - END - (side === "below" ? beyond : 0));
      top = from - strip;
      plate.style.height = `${to - from}px`;
    }
    const x = front * (isMirrored() ? -1 : 1);
    plate.style.visibility = grow === 0 ? "" : "visible";
    plate.style.transform = `translate(${x}px, ${top}px)`;
    copy.style.transform = `translate(${-x}px, ${-top}px)`;

    if (start !== undefined && run === 1 && grow === 1 && at === topOf(start)) land();
    if (!isOpen && start === undefined && open === 0 && grow === 0) rest();
  });

  const isMirrored = (): boolean => surface.matches(":dir(rtl)");

  const floating = createFloating({ opener: root, panel: body, signal }, { side: "below", align: "start", width: "opener", height: 100000, margin: 0, gap: "--xpui-split-button-over" }, (place) => {
    if (side === place.side) return;
    side = place.side as "below" | "above";
    body.setAttribute("data-xpui-at", side);
    write();
    move.set(near === undefined ? {} : { at: topOf(near) });
  });
  body.removeAttribute("popover"); // only while it is open

  /** Over the page, at its own place, and as high as it will be: the surface in it opens. */
  function lift(): void {
    if (body.hasAttribute("data-xpui-at")) return;
    row = main.offsetHeight;
    width = main.offsetWidth;
    side = "below";
    px("row", row);
    px("ways", wayTo(count()));
    px("apart", whole(APART));
    body.setAttribute("data-xpui-at", side);
    write();
    move.set({});
    body.popover = "manual";
    floating.show();
  }
  /** Closed: back in its place on the page. */
  function rest(): void {
    if (!body.hasAttribute("data-xpui-at")) return;
    floating.hide();
    body.removeAttribute("popover");
    body.removeAttribute("data-xpui-at");
    surface.style.removeProperty("height");
    surface.removeAttribute("data-xpui-rounds");
    sign.setAttribute("d", arrow(1));
    for (const name of ["open", "row", "ways", "apart", "shift", "front", "from", "to", "line-from", "line-to", "more-line"]) root.style.removeProperty(`--xpui-split-button-${name}`);
    if (isOver && !busy) line.to({ peek: PEEK.near }, springs.touch, { peek: 1 }); // it came while the block was closing
  }

  /** The words, where they stand now. */
  function write(): void {
    // in the button, and in its slice once more
    for (const one of main.querySelectorAll(".xpui-split-button__word")) one.textContent = now.label;
    for (const one of main.querySelectorAll(".xpui-split-button__done")) one.textContent = now.done;
    const all = ways().map((way) => way.textContent ?? "");
    copy.replaceChildren(
      ...(side === "below" ? [now.label, ...all] : [...all, now.label]).map((label) => {
        const one = page.createElement("span");
        one.textContent = label;
        return one;
      }),
    );
  }

  // ---- opening, pointing, closing ----

  const placeOf = (way: Element | undefined): number => order().indexOf(way as HTMLElement) + 1;

  /** Gives one the colour: out of the line where there was none, else it goes there. None: it goes back into the line. */
  function point(at: number | undefined): void {
    if (start !== undefined || at === near) return;
    if (at !== undefined && at > 0 && isOff(at)) at = undefined;
    near = at;
    if (at === undefined) return move.to({ grow: 0 }, springs.touch, { grow: width });
    if (move.now.grow === 0) move.set({ at: topOf(at) });
    move.to({ grow: 1, at: topOf(at) }, springs.track, { grow: width, at: 1 });
  }
  const isOff = (at: number): boolean => order()[at - 1]?.getAttribute("aria-disabled") === "true";

  /** Which one is under a point. */
  function under(at: Point): number | undefined {
    const { x, y, width: wide, height } = pointIn(list, at);
    if (!isOpen || x < 0 || x >= wide || y < 0 || y >= height) return undefined;
    const away = side === "below" ? y - row : height - row - y; // from the button's edge
    return away < APART ? 0 : Math.min(count(), 1 + Math.floor((away - APART) / row));
  }

  function open(): void {
    if (isOpen || signal.aborted) return;
    if (start !== undefined) return void (again = true); // it closes round what was chosen: first that
    isOpen = true;
    line.to({ peek: 0, aside: 0 }, springs.touch, { peek: 1, aside: 1 });
    if (page.activeElement !== more) more.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    lift();
    bar();
    more.setAttribute("aria-expanded", "true");
    layer.open();
    move.to({ open: 1 }, opening, { open: wayTo(count()) });
  }
  let again = false;
  function close(): void {
    if (!isOpen) return;
    isOpen = false;
    stop();
    more.setAttribute("aria-expanded", "false");
    layer.closed();
    if (start === undefined) point(undefined);
    move.to({ open: 0 }, opening, { open: wayTo(count()) });
  }
  const layer = createLayer({ panel: list, opener: surface, signal }, { close, focus: "opener" });
  body.addEventListener(ADRIFT, close, { signal });

  const go = (at: number): void => {
    const all = ways();
    const way = all.at(((at % all.length) + all.length) % all.length)!;
    way.focus({ preventScroll: true });
    point(placeOf(way));
  };

  // ---- choosing ----

  const act = (): void => void root.dispatchEvent(new CustomEvent(events.act, { bubbles: true, detail: { value: now.value } }));

  /** Back to what it does, without waiting for what it said. */
  function quiet(): void {
    button.reset();
    turnTo(undefined);
  }

  /** What stands at this place is done, and the block closes round it. */
  function choose(at: number): void {
    if (busy || start !== undefined || !isOpen) return;
    const next = at === 0 ? now : actions.find(({ value }) => value === order()[at - 1]?.getAttribute("data-xpui-value"))!;
    button.reset(); // "Saved" or "Try again" was about the one before
    clearTimeout(back);
    drum.set({ turn: 0 });
    point(at);
    start = at;
    again = false;
    near = undefined;
    const was = now;
    now = next;
    bar();
    close();
    move.to({ run: 1 }, opening, { run: Math.max(row, wayTo(at)) });
    before = was;
    act();
  }
  let before: Action = now;

  /** The chosen row is in the button's place: the same colour, with the same word. From here it is the button. */
  function land(): void {
    const at = start!;
    start = undefined;
    if (at > 0) {
      const way = order()[at - 1]!;
      way.setAttribute("data-xpui-value", before.value);
      way.firstElementChild!.textContent = before.label;
    }
    write();
    line.set({ full: 1, done: 0 });
    move.set({ run: 0, grow: 0 });
    bar();
    for (const tell of later.splice(0)) tell();
    if (!busy && main.getAttribute("data-xpui-state") !== "done") drain();
    else if (busy) patience = setTimeout(drain, PATIENCE_MS);
    if (again) open();
  }
  /** What is there of the colour goes into the line. */
  function drain(): void {
    clearTimeout(patience);
    if (line.now.full === 0) return;
    line.set({ done: 0 });
    line.to({ full: 0 }, closing, { full: main.offsetWidth });
  }

  /** None can be chosen while something is under way, and it looks it. */
  function bar(): void {
    list.toggleAttribute("data-xpui-waits", busy && start === undefined);
    for (const way of ways()) {
      if (busy || start !== undefined) way.setAttribute("aria-disabled", "true");
      else way.removeAttribute("aria-disabled");
    }
  }

  // ---- hand and keys ----

  let press: { readonly pointer: number; readonly from: { x: number; y: number }; slides: boolean } | undefined;
  let opened = false; // by the press that is still under way: its click must not close it again
  let hold: ReturnType<typeof setTimeout> | undefined;
  let finger: ReturnType<typeof setTimeout> | undefined;
  function stop(): void {
    clearTimeout(hold);
    clearTimeout(finger);
    press = undefined;
  }

  // press, slide, let go. A mouse opens it as it goes down; a finger may be about to scroll the page, so it has to rest first
  more.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    opened = false;
    press = { pointer: event.pointerId, from: pointIn(more, event), slides: false };
    if (isOpen) return;
    const begin = (): void => {
      if (!press || isOpen) return;
      opened = true;
      open();
    };
    if (event.pointerType === "touch") hold = setTimeout(begin, HOLD_MS);
    else begin();
  }, { signal });
  more.addEventListener("touchmove", (event) => press && isOpen && event.cancelable && event.preventDefault(), { signal, passive: false });
  more.addEventListener("click", ({ detail }) => {
    const isSame = opened && detail !== 0;
    opened = false;
    if (isSame) return;
    if (isOpen) return close();
    open();
    if (detail === 0) go(0);
  }, { signal });
  page.addEventListener("pointermove", (event) => {
    if (event.pointerId !== press?.pointer || !isOpen) return;
    const { x, y } = pointIn(more, event);
    if (!press.slides && Math.hypot(x - press.from.x, y - press.from.y) <= SLOP) return;
    press.slides = true;
    point(under(event));
  }, { signal });
  page.addEventListener("pointerup", (event) => {
    if (event.pointerId !== press?.pointer) return;
    const { slides } = press;
    stop();
    if (!slides || !isOpen) return;
    const at = under(event);
    if (at !== undefined && near === at) choose(at);
    else if (!surface.contains(event.target as Node)) close();
  }, { signal });
  page.addEventListener("pointercancel", ({ pointerId }) => void (pointerId === press?.pointer && stop()), { signal });

  surface.addEventListener("pointermove", (event) => {
    if (isOpen && event.pointerType !== "touch" && !press) point(under(event));
  }, { signal });
  surface.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "touch" && !press) point(undefined);
  }, { signal });
  list.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !isOpen) return;
    const down = (): void => point(under(event));
    if (event.pointerType === "touch") finger = setTimeout(down, FINGER_MS); // it may be about to scroll: then nothing lights
    else down();
    const over = new AbortController();
    for (const type of ["pointerup", "pointercancel"]) page.addEventListener(type, () => {
      over.abort();
      clearTimeout(finger);
      if (type === "pointercancel") point(undefined);
    }, { signal: AbortSignal.any([over.signal, signal]), capture: true });
  }, { signal });
  list.addEventListener("click", (event) => {
    const way = (event.target as Element).closest(".xpui-split-button__way");
    if (way && way.getAttribute("aria-disabled") !== "true") choose(placeOf(way));
  }, { signal });
  // the little room between the two groups belongs to the button
  surface.addEventListener("click", (event) => {
    if (event.target === surface && isOpen && under(event) === 0) choose(0);
  }, { signal });
  // closed again under the pointer, it looks out only once that has been away
  const look = (side: "peek" | "aside", to: keyof typeof PEEK): void => {
    if (to === "rest" ? !busy || side === "aside" : !body.hasAttribute("data-xpui-at")) line.to({ [side]: PEEK[to] }, springs.touch, { [side]: 1 });
  };
  for (const [part, side] of [[main, "peek"], [more, "aside"]] as const) {
    onTouch(part, signal, { near: (on) => look(side, on ? "near" : "rest"), press: () => look(side, "pressed"), release: (done) => look(side, done ? "near" : "rest") });
  }
  main.addEventListener("click", () => {
    if (start !== undefined) return; // it closes round what was chosen, and is at work already: no second time
    if (isOpen) choose(0);
    else act();
  }, { signal });

  let typed = "";
  let typing: ReturnType<typeof setTimeout> | undefined;
  surface.addEventListener("keydown", (event) => {
    const { key } = event;
    if (key === "Enter" && event.repeat) event.preventDefault(); // held down, it would go on pressing whatever has the focus next
    if (event.defaultPrevented || event.isComposing || !key || event.ctrlKey || event.metaKey || event.altKey) return;
    const onMain = main.contains(event.target as Node);
    const all = ways();
    const at = all.indexOf(page.activeElement as HTMLElement);
    const from = at >= 0 ? at : near ? all.indexOf(order()[near - 1]!) : -1;
    const to = ({ ArrowDown: from + 1, ArrowUp: from < 0 ? -1 : from - 1, ...(isOpen && { Home: 0, End: -1 }) } as Record<string, number>)[key];
    if (to !== undefined && !(onMain && !isOpen && !event.altKey)) {
      event.preventDefault();
      open();
      go(to);
    } else if (!isOpen) return;
    else if (key === "Tab") close(); // the focus is on the right part again, and goes on from there
    else if (key.length === 1 && key !== " ") {
      clearTimeout(typing);
      typing = setTimeout(() => (typed = ""), WORD_MS);
      typed += key.toLowerCase();
      const isOne = [...typed].every((one) => one === typed[0]);
      const found = [...all.slice(at + (isOne ? 1 : 0)), ...all].find((way) => way.textContent!.trim().toLowerCase().startsWith(isOne ? typed[0]! : typed));
      if (found) go(all.indexOf(found));
    }
  }, { signal });

  write();

  signal.addEventListener("abort", () => {
    stop();
    clearTimeout(typing);
    clearTimeout(patience);
    clearTimeout(back);
    later.length = 0;
    isOpen = busy = false;
    start = undefined;
    rest();
    bar();
    plate.remove();
    for (const name of ["data-xpui-says", "data-xpui-turns"]) main.removeAttribute(name);
    for (const name of ["full", "peek", "aside-peek", "lit", "aside-lit", "word-at", "result-at", "pitch"]) root.style.removeProperty(`--xpui-split-button-${name}`);
    button.destroy();
  });

  // ---- what the page says ----

  /** A change inside a button is heard by nobody. The same words twice are heard twice. */
  function say(words: string): void {
    said.textContent = "";
    said.textContent = words;
  }
  /** The button shows how the work goes as soon as the word is there that it is about. */
  const shown =
    <Given extends unknown[]>(call: (...given: Given) => void) =>
    (...given: Given): void => {
      if (signal.aborted) return;
      if (start !== undefined) later.push(() => call(...given));
      else call(...given);
    };
  /** It is over, well or not, or was never more than a wish. */
  function end(): void {
    busy = false;
    clearTimeout(patience);
    bar();
  }

  return {
    /** What the button does now. */
    value: (): string => now.value,
    /** The work has begun, or has got further: `share` from 0 to 1. `false` puts the button back. */
    setWorking: shown((on: boolean, known?: number) => {
      button.setWorking(on, known);
      busy = on;
      if (on) line.to({ peek: PEEK.near }, springs.touch, { peek: 1 }); // until it breathes
      if (on && main.getAttribute("data-xpui-says") === "failed") turnTo(undefined);
      if (!on || known !== undefined) drain();
      bar();
    }),
    done: shown(() => {
      button.done();
      turnTo("done");
      // the colour of the chosen row is still there: it stays until the button's own has grown under it
      if (line.now.full > 0) line.to({ full: 1, done: 1 }, growing);
      end();
      say(now.done);
    }),
    fail: shown(() => {
      busy = false;
      button.fail();
      turnTo("failed");
      drain();
      end();
      say(main.querySelector(".xpui-button__failed")?.textContent ?? "");
    }),
    reset: shown(() => {
      busy = false;
      quiet();
      drain();
      end();
    }),
  };
});
