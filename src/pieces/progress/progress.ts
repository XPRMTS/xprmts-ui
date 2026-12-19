import { mount as mountButton } from "../button/button.ts";
import { createSprings } from "../../behaviours/springs.ts";
import { createMount } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";

export const defaults = {};

/** Milliseconds a screen reader is left in peace after it was told how far the work is. The end and "not known" are told at once. */
const PEACE = 10_000;
/** On the progress, when the example's own button was pressed. Not the label, which hands a press on to the native `progress` and so counts twice. */
export const START = "xpui-progress-start";
/** How long the bar is when a page does not say: a share runs until less than half a pixel of it is left. */
const BAR = 300;

/** The number as it is written to the right of the label. */
export const percentOf = (share: number): string => `${Math.round(share * 100)}%`;

type Mode = "known" | "unknown" | "done";

/**
 * A bar for work under way: it shows the share it has been told, and has a look for "not known". The share is never
 * invented. The fill is two things on two springs: its front end hurries to the new share, and its body follows slowly,
 * so the faster the share grows, the longer the stretch between them. The number is read from the front end in every frame,
 * so it never says anything else than the bar does.
 */
export const mount = createMount(defaults, ({ root, motion, signal }) => {
  const find = (name: string): HTMLElement => root.querySelector<HTMLElement>(`.xpui-progress__${name}`)!;
  const [field, drawing, percent, said, label] = ["field", "drawing", "percent", "said", "label"].map(find) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  const native = root.querySelector<HTMLProgressElement>(".xpui-progress__native")!;
  const control = find("button");
  const button = control && mountButton(control);
  const contact = find("contact");
  const count = find("count");
  const done = find("done");
  const working = find("working");

  const waiting = working.textContent;
  const written = native.hasAttribute("value") ? Number(native.getAttribute("value")) / 100 : null;
  let mode = (field.getAttribute("data-xpui-mode") as Mode | null) ?? "known";
  let paused = false;
  let share = written ?? 0;
  let news = false;
  let waits: ReturnType<typeof setTimeout> | undefined;

  /** The share is a way of this many pixels: the movement ends when under half a pixel of it is left, and never one frame earlier. */
  const way = (): number => drawing.offsetWidth || BAR;
  const draw = ({ body, front }: { readonly body: number; readonly front: number }): void => {
    const seen = percentOf(front);
    if (contact) {
      const shown = mode === "unknown" ? 0 : front;
      contact.style.setProperty("--xpui-progress-reveal", String(shown));
      const completed = Math.floor(Math.round(shown * 100) / 25);
      const text = paused && mode !== "unknown" ? "Paused · " + completed + "/4" : completed + " of 4 complete";
      if (count.textContent !== text) count.textContent = text;
    }
    if (percent.textContent !== seen) percent.textContent = seen;
    // "Done" takes the place of the number when the fill is there, and not while it is still on its way
    field.setAttribute("data-xpui-mode", mode === "done" && seen !== percentOf(1) ? "known" : mode);
    const isMoving = body !== share || front !== share;
    if (isMoving) {
      // the body never runs ahead of the front
      drawing.style.setProperty("--xpui-progress-body", String(Math.min(body, front)));
      drawing.style.setProperty("--xpui-progress-front", String(front));
    } else {
      drawing.style.removeProperty("--xpui-progress-body");
      drawing.style.removeProperty("--xpui-progress-front");
    }
  };
  const shape = createSprings({ root, motion, signal }, { body: share, front: share }, draw);

  function words(): string {
    const name = label.textContent?.trim() ?? "";
    if (paused) return `${name}: Paused${mode === "unknown" ? "" : ", " + percentOf(share)}`;
    return `${name}: ${mode === "unknown" ? (working.textContent ?? "") : mode === "done" ? (done.textContent ?? "") : percentOf(share)}`;
  }
  function say(): void {
    waits = undefined;
    if (!news) return;
    news = false;
    said.textContent = words();
    waits = setTimeout(say, PEACE);
  }
  function tell(now: boolean): void {
    news = true;
    if (now) {
      clearTimeout(waits);
      waits = undefined;
    }
    if (waits === undefined) say();
  }

  // the example's button says so itself: a click on the label is two clicks in the root
  root.addEventListener(
    "click",
    ({ target }) => {
      if ((target as Element).closest(".xpui-progress__button")) root.dispatchEvent(new CustomEvent(START, { bubbles: true }));
    },
    { signal },
  );

  signal.addEventListener("abort", () => {
    button?.destroy();
    clearTimeout(waits);
    draw({ body: share, front: share });
  });

  return {
    /** How far the work is, from 0 to 1. `null` where that is not known: a blade travels instead. */
    set(next: number | null, options: { paused?: boolean } = {}): void {
      if (signal.aborted) return;
      const before = mode;
      const wasPaused = paused;
      paused = !!options.paused && !(next !== null && next >= 1);
      if (paused !== wasPaused) {
        root.toggleAttribute("data-xpui-paused", paused);
        working.textContent = paused ? "Paused" : waiting;
      }
      if (next === null || !Number.isFinite(next)) {
        mode = "unknown";
        native.removeAttribute("value");
      } else {
        share = Math.min(1, Math.max(0, next));
        mode = share >= 1 ? "done" : "known";
        native.value = Math.round(share * 100);
        drawing.style.setProperty("--xpui-progress-at", String(share));
        // from nothing known the fill begins at the start, and from the end it begins again
        if (before === "unknown") shape.set({ body: 0, front: 0 });
        const px = way();
        shape.to({ front: share }, springs.touch, { front: px });
        // a share that falls takes the body back with the front, at one pace
        shape.to({ body: share }, share < shape.now.body ? springs.touch : springs.share, { body: px });
      }
      if (paused) shape.set({ body: share, front: share });
      else draw(shape.now);
      if (paused !== wasPaused || mode !== before || mode === "known") tell(paused !== wasPaused || mode !== "known");
    },
    /** What it shows: the share, or `null`, and whether it has closed. */
    now: (): { share: number | null; done: boolean } => ({ share: mode === "unknown" ? null : share, done: mode === "done" }),
  };
});
