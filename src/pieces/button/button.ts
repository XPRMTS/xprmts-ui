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

/** How far the slice stands out beyond its width at rest, in px of a medium button. The stylesheet scales it. */
const GROWN = { rest: 0, near: 4, pressed: 7, failed: 5, breath: [24, 3], still: 13 } as const;

const sweep = defineSpring(484, 1);
const closing = defineSpring(324, 1);
const goingBack = defineSpring(400, 1);

type Shown = "working" | "done" | "failed" | undefined;
/** What a page can open with: "Saved" is only ever seen on the way. */
const SENT = ["working", "failed"] as const;

/**
 * One block with a thin slice at its end, and the slice is where the button tells what it is doing. It shows only what it
 * has been told: `setWorking(true)`, a share when one is known, then `done()` or `fail()`. The click is the browser's own.
 */
export const mount = createMount(defaults, ({ root, options, motion, signal }) => {
  const block = root.querySelector<HTMLElement>(".xpui-button__block")!;
  const slice = root.querySelector<HTMLElement>(".xpui-button__slice")!;
  const words = root.querySelector<HTMLElement>(".xpui-button__words")!;

  let shown: Shown = SENT.find((name) => name === root.getAttribute("data-xpui-state"));
  /** Work is going on, shown or not yet. */
  let busy = shown === "working";
  let share: number | undefined;
  let near = false;
  let held = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const light = createLight([{ layer: block, ...(isMain() && { on: "block" as const }) }, { layer: slice, on: "accent" }], signal);
  const cut = createSprings({ root, motion, signal }, { grown: shown === "failed" ? GROWN.failed : shown ? GROWN.pressed : GROWN.rest, share: 0, open: shown ? 1 : 0 }, (now) => {
    root.style.setProperty("--xpui-button-grown", String(now.grown));
    root.style.setProperty("--xpui-button-share", String(now.share));
    root.style.setProperty("--xpui-button-open", String(now.open));
  });

  function isMain(): boolean {
    const kind = root.getAttribute("data-xpui-kind");
    return kind === null || kind === "main";
  }
  const takesNoPress = (): boolean => busy || shown === "done" || root.matches(":disabled");

  /** The slice carries the same words as the block, so they change colour where the cut runs through them. */
  function copyWords(): void {
    const copy = slice.querySelector(".xpui-button__words");
    if (copy?.isEqualNode(words)) return;
    copy?.remove();
    slice.append(words.cloneNode(true));
  }

  function show(state: Shown): void {
    shown = state;
    if (state) root.setAttribute("data-xpui-state", state);
    else root.removeAttribute("data-xpui-state");
    say("aria-busy", busy);
    say("aria-disabled", busy || state === "done");
  }
  function say(name: string, on: boolean): void {
    if (on) root.setAttribute(name, "true");
    else root.removeAttribute(name);
  }

  /** How it stands when nothing is under way: whole, or parted under a pointer, or open because it failed. */
  function settle(spring: Spring): void {
    const failed = shown === "failed";
    cut.to({ share: 0, grown: held ? GROWN.pressed : failed ? GROWN.failed : near ? GROWN.near : GROWN.rest }, spring);
    cut.to({ open: held || failed || near ? 1 : 0 }, spring === springs.touch ? springs.track : spring);
  }
  const answer = (): void => void (busy || shown === "done" || settle(springs.touch));

  function letGo(towards?: "end"): void {
    if (!held) return;
    held = false;
    root.setAttribute("data-xpui-held", "false");
    light.leave(towards);
  }

  /** A known share is the slice's exact share of the button. With no known length it breathes, and never grows past that. */
  function work(beat = 0): void {
    clearTimeout(timer);
    if (share !== undefined) return cut.to({ share, grown: 0, open: 1 }, springs.share);
    if (motion.reduced) return cut.to({ share: 0, grown: GROWN.still, open: 1 }, springs.breathe);
    cut.to({ share: 0, grown: GROWN.breath[beat % 2]!, open: 1 }, springs.breathe);
    timer = setTimeout(() => work(beat + 1), BREATH_MS);
  }

  function setWorking(on: boolean, known?: number): void {
    if (!on) {
      if (!busy) return; // "Saved" and "Try again" are not cut short by a `finally`
      busy = false;
      clearTimeout(timer);
      show(undefined);
      settle(closing);
      return;
    }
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
    letGo("end");
    copyWords();
    show("done");
    cut.to({ share: 1, open: 1 }, sweep);
    timer = setTimeout(() => {
      show(undefined);
      settle(closing);
    }, Math.max(0, options.holdMs));
  }

  function fail(): void {
    clearTimeout(timer);
    busy = false;
    copyWords();
    show("failed");
    settle(goingBack);
  }

  onTouch(root, signal, {
    near(on) {
      near = on;
      answer();
    },
    press(at) {
      if (takesNoPress()) return;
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
    if (!busy && shown !== "done") return;
    press.preventDefault();
    press.stopImmediatePropagation();
  }, { signal, capture: true });

  motion.onChange(() => void (shown === "working" && work()));

  root.setAttribute("data-xpui-held", "false");
  copyWords();
  if (shown === "working") work();

  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    if (shown === "done" || (busy && shown !== "working")) {
      busy = false;
      show(undefined);
    }
    root.removeAttribute("data-xpui-held");
    for (const name of ["grown", "share", "open"]) root.style.removeProperty(`--xpui-button-${name}`);
    slice.replaceChildren();
  });

  return {
    /**
     * Work has begun, or has got further: `share` is how much of it is done, from 0 to 1. Leave it out while that is not
     * known. `false` puts the button back without a word.
     */
    setWorking,
    /** It worked. All slice, a tick and the words for it; then it closes by itself and takes a press again. */
    done,
    /** It did not. The slice goes back, in the colour of trouble, and stays open until the work begins again. */
    fail,
  };
});
