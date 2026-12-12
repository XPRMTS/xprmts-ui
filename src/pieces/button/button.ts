import { createLight } from "../../behaviours/light.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { onTouch } from "../../behaviours/touch.ts";
import { createMount } from "../../core/runtime/index.ts";
import { defineSpring, type Spring } from "../../core/spring.ts";
import { springs } from "../../tokens/motion.ts";

export const defaults = {
  /** Milliseconds that "Saved" stays before the button closes. */
  holdMs: 1150,
};

/** Work that is over sooner never shows that it was under way. */
const PATIENCE_MS = 150;
const BREATH_MS = 620;
/** A word the button may break, as in markup.ts, for words that were written by hand. */
const LONG_WORD = /[\p{L}\p{M}\p{N}]{14}/u;

/** How far the slice stands out beyond its width at rest, in px of a medium button. The stylesheet scales it. */
const GROWN = { rest: 0, near: 4, pressed: 7, failed: 5, closed: -9 } as const;
/** Between its width at rest, 0, and the widest the words leave room for, 1. */
const BREATH = { out: 1, in: 0.2, still: 0.6 } as const;

/** The open cut closes behind the words: all of it 2px before the first letter, and it begins this many px sooner. */
const CLOSES = { by: 2, over: 10 } as const;
const USUAL = [CLOSES.over, CLOSES.over] as const;
/** The widest open cut, and what the words keep from the edge when they step aside. Both as in the stylesheet, in px. */
const GAP = 4;
const EDGE = 12;

const sweep = defineSpring(484, 1);
const closing = defineSpring(324, 1);
const goingBack = defineSpring(400, 1);
/** Runs while one word takes the place of another. It is at SWAPPED after `times.press`, when the new one begins to show. */
const swapping = defineSpring(1600, 1);
const SWAPPED = 0.87;
/** And here the old one is gone for good: a browser begins to fade it a picture or two later. */
const GONE = 0.98;
/** Of the way to "Saved", or back, at most this much is left when the new word begins to show. */
const LEFT = 0.6;

/** In px from the start of the button. */
interface Place {
  readonly from: number;
  readonly to: number;
  /** Half as high as the closed part has to be. */
  readonly half: number;
}
const around = (a: Place, b: Place): Place => ({ from: Math.min(a.from, b.from), to: Math.max(a.to, b.to), half: Math.max(a.half, b.half) });
/** Letters of other scripts may reach out of their line, where another font steps in for them. */
const DEEP = /[^\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Common}\p{Script=Inherited}]/u;
/** One number for the side where the words start, one for the side where they end. */
type Sides = readonly [start: number, end: number];
type Shown = "working" | "done" | "failed" | "resting" | undefined;
/** What a page can open with: "Saved" is only ever seen on the way. */
const SENT = ["working", "failed", "resting"] as const;

/**
 * One block with a thin slice at its end, and the slice is where the button tells what it is doing. It shows only what it
 * has been told: `setWorking(true)`, a share when one is known, then `done()` or `fail()`. The click is the browser's own.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const block = root.querySelector<HTMLElement>(".xpui-button__block")!;
  const slice = root.querySelector<HTMLElement>(".xpui-button__slice")!;
  const words = root.querySelector<HTMLElement>(".xpui-button__words")!;

  /** What the markup came with, until the script has said something newer: `destroy` puts it back. */
  let written: Shown = SENT.find((name) => name === root.getAttribute("data-xpui-state"));
  let shown: Shown = written;
  /** Work is going on, shown or not yet. */
  let busy = shown === "working";
  /** There is nothing to do here until `setResting(false)`. */
  let resting = shown === "resting";
  let share: number | undefined;
  let near = false;
  let held = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Whose words can still be seen on their way out. */
  let leaving: ReadonlySet<Shown> = new Set();
  let sizes: ResizeObserver | undefined;
  /** Where the words stand, and how far they step aside. */
  let line: { readonly wide: number; readonly aside: number; readonly now: Place; readonly before: Place } | undefined;
  /** How the cut closes while one word takes the place of another: see `setOut`. */
  let over: Sides = USUAL;
  let passed: 0 | 1 | undefined;

  const light = createLight([{ layer: block, ...(isMain() && { on: "block" as const }) }, { layer: slice, on: "accent" }], signal);
  const cut = createSprings(
    { root, motion, signal },
    {
      grown: resting ? GROWN.closed : shown === "failed" ? GROWN.failed : GROWN.rest,
      share: 0,
      open: busy || shown === "failed" ? 1 : 0,
      breath: busy ? BREATH.still : 0,
      aside: busy ? 1 : 0,
      swap: 1,
    },
    (now) => {
      for (const [name, value] of Object.entries(now)) if (name !== "swap") root.style.setProperty(`--xpui-button-${name}`, String(value));
      close();
    },
  );

  /**
   * Measures the words of the state it is in, and those on their way out. Only when they change, or the room they stand in
   * does: nothing is read on the way.
   */
  function measure(): void {
    const boxOf = (state: Shown): HTMLElement | null => words.querySelector(`.xpui-button__${state ?? "label"}`) ?? words.querySelector(".xpui-button__label");
    const box = boxOf(shown);
    if (!box) return;
    const wide = root.offsetWidth;
    const isRtl = block.matches(":dir(rtl)"); // as the stylesheet asks it
    const styled = root.ownerDocument.defaultView?.getComputedStyle(block); // none in a template: it is measured again on the page
    const px = (length: string | undefined): number => Number.parseFloat(length ?? "") || 0;
    const place = (box: HTMLElement): Place => {
      const left = words.offsetLeft + box.offsetLeft;
      const from = isRtl ? wide - left - box.offsetWidth : left;
      const air = DEEP.test(box.textContent ?? "") ? 1 + px(styled?.fontSize) / 5 : 1;
      return { from, to: from + box.offsetWidth, half: box.offsetHeight / 2 + air };
    };
    const now = place(box);
    const before = [...leaving].map((state) => place(boxOf(state) ?? box));
    line = { wide, aside: Math.max(0, px(styled?.paddingInlineStart) - EDGE), now, before: before.length > 0 ? before.reduce(around) : now };
    close();
    if (sizes || signal.aborted) return;
    sizes = new ResizeObserver(measure); // a narrower window, a font that comes late, another word
    for (const box of [root, words, ...words.children]) sizes.observe(box);
  }

  /**
   * The stretch where letters can be seen. One word is gone before the next one comes: until then its edges only move
   * outwards, to where the next will be, and after that they come in.
   */
  function stretch({ now, before }: NonNullable<typeof line>): Place {
    const { swap } = cut.now;
    const out = Math.min(1, swap / SWAPPED);
    const rest = Math.min(1, (1 - swap) / (1 - GONE));
    const edge = (old: number, next: number, outer: typeof Math.max): number => outer(old + (next - old) * out, next + (old - next) * rest);
    return {
      from: edge(before.from, passed === 0 ? Math.max(now.from, before.from) : now.from, Math.min),
      to: edge(before.to, passed === 1 ? Math.min(now.to, before.to) : now.to, Math.max),
      half: edge(before.half, now.half, Math.max),
    };
  }

  /** How far the cut is from there, on the side where the words start and on the one where they end. Below 0 it isn't on that side. */
  function farFrom({ from, to }: Place, share = cut.now.share): Sides {
    const end = line!.wide * (1 - share);
    const moved = cut.now.aside * line!.aside;
    return [from - moved - end, end - GAP - (to - moved)];
  }

  /**
   * Other words come, and the cut sets out to one end. It closes along the whole way it has to the words, so it doesn't snap
   * shut when it is fast. And it doesn't close for words that it will have passed before they can be seen.
   */
  function setOut(): void {
    [over, passed] = [USUAL, undefined];
    if (!line || shown === "working") return; // while it works the share goes where it is told
    const { share } = cut.now;
    const to = shown === "done" ? 1 : 0;
    const [start, end] = farFrom(line.before);
    const along = (far: number): number => Math.max(CLOSES.over, far - CLOSES.by);
    over = to === 1 ? [CLOSES.over, along(end)] : [along(start), CLOSES.over];
    if (farFrom(line.now, to + (share - to) * LEFT)[to === 1 ? 0 : 1] > CLOSES.by) passed = to === 1 ? 0 : 1;
  }

  /** Closes the cut behind the words: all the way as long as a letter could lie in it. */
  function close(): void {
    let half = 0;
    if (line && cut.now.share > 0) {
      const letters = stretch(line);
      half = letters.half * Math.max(0, Math.min(1, ...farFrom(letters).map((far, side) => 1 - (far - CLOSES.by) / over[side]!)));
    }
    root.style.setProperty("--xpui-button-half", `${half}px`);
  }

  function isMain(): boolean {
    const kind = root.getAttribute("data-xpui-kind");
    return kind === null || kind === "main";
  }
  const takesNoPress = (): boolean => isDeaf() || root.matches(":disabled");
  /** It takes no press, and keeps the focus. */
  const isDeaf = (): boolean => busy || shown === "done" || shown === "resting";

  /** The slice carries the same words as the block, so they change colour where the cut runs through them. */
  function copyWords(): void {
    const copy = slice.querySelector(".xpui-button__words");
    if (copy?.isEqualNode(words)) return;
    copy?.remove();
    slice.append(words.cloneNode(true));
    if (Array.from(words.children).some(({ textContent }) => LONG_WORD.test(textContent ?? ""))) root.setAttribute("data-xpui-long", "");
  }

  function show(state: Shown): void {
    if (state !== shown) {
      leaving = new Set(cut.now.swap < GONE ? leaving : []).add(shown);
      shown = state;
      measure();
      setOut();
      if (!signal.aborted) {
        cut.set({ swap: 0 });
        cut.to({ swap: 1 }, swapping);
      }
    }
    if (state) root.setAttribute("data-xpui-state", state);
    else root.removeAttribute("data-xpui-state");
    say("aria-busy", busy);
    say("aria-disabled", isDeaf());
  }
  function say(name: string, on: boolean): void {
    if (on) root.setAttribute(name, "true");
    else root.removeAttribute(name);
  }

  /** How it stands when nothing is under way: whole, or parted under a pointer, or open because it failed. */
  function settle(spring: Spring): void {
    cut.to({ share: 0, breath: 0, aside: 0 }, spring);
    if (shown === "resting") return cut.to({ grown: GROWN.closed, open: 0 }, spring);
    const failed = shown === "failed";
    cut.to({ grown: held ? GROWN.pressed : failed ? GROWN.failed : near ? GROWN.near : GROWN.rest }, spring);
    cut.to({ open: held || failed || near ? 1 : 0 }, spring === springs.touch ? springs.track : spring);
  }
  const answer = (): void => void (isDeaf() || settle(springs.touch));

  function letGo(towards?: "end"): void {
    if (!held) return;
    held = false;
    root.setAttribute("data-xpui-held", "false");
    light.leave(towards);
  }

  function goHome(): void {
    if (!resting) written = undefined;
    show(resting ? "resting" : undefined);
    settle(closing);
  }

  /** A known share is the slice's exact share of the button, and the words stand still. With no known length it breathes. */
  function work(beat = 0): void {
    clearTimeout(timer);
    const isKnown = share !== undefined;
    cut.to({ share: share ?? 0, grown: 0, open: 1, aside: isKnown ? 0 : 1 }, springs.share);
    if (isKnown) return cut.to({ breath: 0 }, springs.share);
    if (motion.reduced || !isMain()) return cut.to({ breath: BREATH.still }, springs.breathe); // the others have no slice
    cut.to({ breath: beat % 2 ? BREATH.in : BREATH.out }, springs.breathe);
    timer = setTimeout(() => work(beat + 1), BREATH_MS);
  }

  function setWorking(on: boolean, known?: number): void {
    if (!on) {
      if (!busy) return; // "Saved" and "Try again" are not cut short by a `finally`
      busy = false;
      clearTimeout(timer);
      goHome();
      return;
    }
    if (shown === "done" && known !== undefined) return; // news of work that is over
    share = known !== undefined && Number.isFinite(known) ? Math.min(1, Math.max(0, known)) : undefined;
    if (busy) {
      if (shown === "working") work();
      return;
    }
    clearTimeout(timer);
    busy = true;
    letGo("end");
    copyWords();
    show(shown); // the same words for now, but it takes no second press
    if (!shown) cut.to({ grown: GROWN.near, open: 1 }, springs.touch);
    timer = setTimeout(() => {
      show("working");
      work();
    }, PATIENCE_MS);
  }

  function done(): void {
    clearTimeout(timer);
    busy = false;
    written = undefined;
    letGo("end");
    copyWords();
    show("done");
    cut.to({ share: 1, open: 1, aside: 0 }, sweep);
    timer = setTimeout(goHome, Math.max(0, options.holdMs));
  }

  function fail(): void {
    clearTimeout(timer);
    busy = false;
    written = undefined;
    copyWords();
    show("failed");
    settle(goingBack);
  }

  function reset(): void {
    if (!busy && shown !== "done" && shown !== "failed") return;
    clearTimeout(timer);
    busy = false;
    goHome();
  }

  function setResting(on: boolean): void {
    resting = on;
    if (busy || shown === "done" || on === (shown === "resting")) return; // it rests when that is over
    letGo();
    copyWords();
    goHome();
  }

  onTouch(root, signal, {
    near(on) {
      near = on;
      answer();
    },
    press(at) {
      if (takesNoPress()) return;
      copyWords();
      held = true;
      root.setAttribute("data-xpui-held", "true");
      light.hold(at);
      answer();
    },
    drag(at) {
      if (held) light.follow(at);
    },
    release(gone) {
      letGo(gone && isMain() ? "end" : undefined);
      answer();
    },
  });

  // a button that works keeps the focus, so it is not `disabled`: it swallows the press instead
  root.addEventListener("click", (press) => {
    if (!isDeaf()) return;
    press.preventDefault();
    press.stopImmediatePropagation();
  }, { signal, capture: true });

  motion.onChange(() => void (shown === "working" && work()));

  root.setAttribute("data-xpui-held", "false");
  copyWords();
  if (shown) measure();
  if (shown === "working") work();

  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    sizes?.disconnect();
    busy = written === "working";
    show(written);
    root.removeAttribute("data-xpui-held");
    for (const name of ["grown", "share", "open", "breath", "aside", "half"]) root.style.removeProperty(`--xpui-button-${name}`);
    slice.replaceChildren();
  });

  /** Work often outlives its button. What it says then must not reach a copy that was mounted since. */
  const whileMounted =
    <Given extends unknown[]>(call: (...given: Given) => void) =>
    (...given: Given): void => void (signal.aborted || call(...given));

  return {
    /**
     * Work has begun, or has got further: `share` is how much of it is done, from 0 to 1. Leave it out while that is not
     * known. `false` puts the button back without a word.
     */
    setWorking: whileMounted(setWorking),
    /** It worked. All slice, a tick and the words for it; then it closes by itself and takes a press again. */
    done: whileMounted(done),
    /** It did not. The slice goes back, in the colour of trouble, and stays open until the work begins again. */
    fail: whileMounted(fail),
    /** As if nothing had happened, from "Saving", "Saved" or "Try again": for when what it was about has changed. */
    reset: whileMounted(reset),
    /**
     * There is nothing to do here, as on "In use": quiet, no slice, and no press. Asked for while it says "Saved", it rests
     * when that is over. Unlike `disabled` it keeps the focus.
     */
    setResting: whileMounted(setResting),
  };
});
