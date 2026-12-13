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

const sweep = defineSpring(484, 1);
const closing = defineSpring(324, 1);
const goingBack = defineSpring(400, 1);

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

  const light = createLight([{ layer: block, ...(isMain() && { on: "block" as const }) }, { layer: slice, on: "accent" }], signal);
  const cut = createSprings(
    { root, motion, signal },
    {
      grown: resting ? GROWN.closed : busy ? GROWN.rest : grownAtRest(),
      share: 0,
      open: 0,
      breath: busy ? BREATH.still : 0,
      aside: busy ? 1 : 0,
    },
    (now) => {
      for (const [name, value] of Object.entries(now)) root.style.setProperty(`--xpui-button-${name}`, String(value));
      if (now.share === 0 && now.breath === 0) root.removeAttribute("data-xpui-closes");
    },
  );

  /** One of a pair has no slice until it works, and neither has one with only an icon. */
  function hasSlice(): boolean {
    return root.getAttribute("data-xpui-slice") !== "none" && root.getAttribute("data-xpui-icon") !== "only";
  }
  function grownAtRest(): number {
    const failed = shown === "failed";
    if (!hasSlice()) return failed ? GROWN.rest : GROWN.closed;
    return held ? GROWN.pressed : failed ? GROWN.failed : near ? GROWN.near : GROWN.rest;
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
    shown = state;
    if (state) root.setAttribute("data-xpui-state", state);
    else root.removeAttribute("data-xpui-state");
    say("aria-busy", busy);
    say("aria-disabled", isDeaf());
  }
  function say(name: string, on: boolean): void {
    if (on) root.setAttribute(name, "true");
    else root.removeAttribute(name);
  }

  /** How it stands when nothing is under way: whole, or parted under a pointer. Only a pointer parts it. */
  function settle(spring: Spring): void {
    cut.to({ share: 0, breath: 0, aside: 0 }, spring);
    if (shown === "resting") return cut.to({ grown: GROWN.closed, open: 0 }, spring);
    cut.to({ grown: grownAtRest() }, spring);
    cut.to({ open: shown !== "failed" && hasSlice() && (held || near) ? 1 : 0 }, spring === springs.touch ? springs.track : spring);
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
    if (cut.now.share > 0 || cut.now.breath > 0) root.setAttribute("data-xpui-closes", ""); // the colour of the work stays until its slice is back
    show(resting ? "resting" : undefined);
    settle(closing);
  }

  /** A known share is the slice's exact share of the button, and the words stand still. With no known length it breathes. */
  function work(beat = 0): void {
    clearTimeout(timer);
    const isKnown = share !== undefined;
    cut.to({ share: share ?? 0, grown: 0, open: 0, aside: isKnown ? 0 : 1 }, springs.share);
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
    if (!shown && hasSlice()) cut.to({ grown: GROWN.near, open: 0 }, springs.touch);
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
    cut.to({ share: 1, open: 0, aside: 0 }, sweep);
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
  if (shown === "working") work();

  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    busy = written === "working";
    show(written);
    for (const name of ["data-xpui-held", "data-xpui-closes"]) root.removeAttribute(name);
    for (const name of ["grown", "share", "open", "breath", "aside"]) root.style.removeProperty(`--xpui-button-${name}`);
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
    /** It did not. The slice goes back, in the colour of trouble, and stays so until the work begins again. */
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
