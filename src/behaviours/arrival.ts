import type { Motion } from "../core/runtime/index.ts";

/**
 * Tells a piece when a part of the page ARRIVES: comes in at the bottom of the screen. It is the one rule for everything that
 * shows itself as the reader reaches it (the scroll reveal, a section title), so that two of them on one page never disagree.
 * Every case where a part must be there whole and at once is decided here, never in the caller.
 *
 * What it does:
 * - Only a part that lies wholly below the screen at its first report waits (`wait`): nobody can have seen it. A part in view,
 *   above it (scrolled past), beside it (a sideways row) or without a size is as the page wrote it, and so is every part while
 *   less movement is asked for (`motion.reduced`, read at that first report). `motion` is required: without it reduced
 *   motion would be ignored and two callers could disagree.
 * - A waiting part arrives (`arrive`) when it crosses the line, `LINE` (10 %) above the bottom of the screen, after it was seen
 *   coming in at the bottom edge. Parts that cross in one report arrive in one call.
 * - A part that is whole in view in one go (a short one, a quick flick, the foot of a page) arrives at once. One that stays in
 *   view and never reaches the line (the very end of a page) arrives after `DWELL_MS`, so nothing waits for ever.
 * - A waiting part is `now`, whole and at once, with no `arrive`, when: it is shown past the line without having been seen at
 *   the bottom edge (a link, find in page, `:target`, a script's scroll); it is carried above the screen; focus reaches it or
 *   anything in it; stillness is asked for later (reduced motion on, or the page's `still`); the signal aborts.
 * - Also `now`: a part not seen coming that lies whole in view under the line (the foot of the page, where no line is above
 *   it) when a link, the address or `:target` names it, or when, in the same frame, another part on the page (of any caller
 *   of this behaviour) was shown past the line unseen, so the screen was moved and not scrolled. Known limit: a script's
 *   jump to such a part, with nothing else waiting to be skipped and no name, looks like a quick scroll, and it rises.
 * - A part is watched once. One that arrived or was shown is never watched again, also when the page moves it.
 * - Nothing is tied to the scroll: two observers say where a part is, and the answer is a call. No scroll listener, no frame loop.
 *
 * What stays the caller's: how a part looks while it waits, comes in and is shown (the three calls only say when), and what
 * happens to a part after `arrive`: the rest of its own rise, and putting it back when stillness or the end comes. Once it has
 * arrived this behaviour says nothing more about it, except the one `now` that may follow in the same task (see `now`), which
 * must end the rise. The caller also tells it which parts there are: `watch` for the ones the page brings, `release` for the
 * ones the page takes away.
 *
 * This is not `reveal.ts`, which is how a piece draws itself open.
 */
export const LINE = 0.1;
/** A part in view this long without reaching the line arrives anyway. */
export const DWELL_MS = 450;
/** How far above the screen the edge observer reaches, in px. */
const ABOVE = 1_000_000;

export interface Arrival {
  readonly part: HTMLElement;
  /** Where the part was when it was reported. */
  readonly box: DOMRectReadOnly;
}

export interface ArrivalHooks {
  /** The part lies wholly below the screen: make it wait. Called once, only where less movement is not asked for. */
  wait(part: HTMLElement): void;
  /**
   * These waiting parts come in now. They are not watched any more. `now` may still follow for the same part in the same task
   * (when another caller finds in that frame that the screen was moved, or during a dwell): it must cancel a rise that
   * `arrive` has started, whole and at once.
   */
  arrive(arriving: readonly Arrival[]): void;
  /**
   * This part is there whole and at once, without motion. It is not watched any more. It is usually a waiting part, but it
   * can also be one that `arrive` was just called for, in the same task: end any rise already started, so it is never drawn rising.
   */
  now(part: HTMLElement): void;
  /** The piece's own `motion` (from `createMount`): read at each first report, and when it turns to reduced every waiting part is `now`. */
  readonly motion: Motion;
}

export interface Watching {
  /** Starts to watch a part. Ignored: anything that is not an element, a part that was ever watched before, and anything after the end. */
  watch(part: HTMLElement): void;
  /**
   * Stops watching a part that is being watched (waiting or not yet reported), which the caller has taken care of itself (it was
   * taken away). It is not watched again if it comes back. Ignored for anything else, such as a text node or a part it never held.
   */
  release(part: HTMLElement): void;
}

/**
 * When the screen was last moved rather than scrolled, once for the whole page: every part that watches arrival (the pieces
 * and the titles alike) sees the same frame, so none of them lets a part rise that another has shown at once. `at` is the
 * time of the report in which a part was found shown past the line without having been seen coming. `undo` holds the parts
 * that were let come in during one frame, before anyone knew: if that frame turns out to be a move, they are shown at once
 * instead (all the observers of a frame report in one task, before it is drawn).
 *
 * It lives on the window under a key of the symbol registry, not in this module: each piece is built as a bundle of its own
 * with this file copied into it, and the copies must still find the same record, like `globalThis.XPUI`. Its shape is
 * the contract between them; change it only in a way every copy still reads.
 */
interface Moves {
  at?: number;
  undo: { time: number; run: () => void }[];
}
const KEY = Symbol.for("xpui.arrival");
const movesOf = (view: object): Moves => {
  const page = view as { [KEY]?: Moves };
  return (page[KEY] ??= { undo: [] });
};

/**
 * Watches the arrival of the parts the caller adds. Where the browser cannot say where a part is, nothing waits: every part is
 * as written.
 */
export function watchArrival(view: Window & typeof globalThis, signal: AbortSignal, hooks: ArrivalHooks): Watching {
  if (!view.IntersectionObserver) return { watch: () => undefined, release: () => undefined };

  const phases = new Map<HTMLElement, "new" | "waiting">();
  /** Every part that was ever watched: one that arrived is not watched again, also when the page moves it. */
  const seen = new WeakSet<HTMLElement>();
  const dwelling = new Map<HTMLElement, ReturnType<typeof setTimeout>>();
  /** Waiting parts that were seen coming in at the bottom edge and have not left it again. */
  const entered = new Set<HTMLElement>();

  // The edge of the screen, and everything above it too: a part that waits and is carried up past the top is reported there, and
  // shown, before anyone scrolls back to it. Then the line above the bottom.
  const edge = new view.IntersectionObserver((entries) => onEdge(entries), { rootMargin: `${ABOVE}px 0px 0px 0px`, threshold: 0 });
  const line = new view.IntersectionObserver((entries) => onLine(entries), { rootMargin: `0px 0px ${-LINE * 100}% 0px`, threshold: 0 });
  const moved = movesOf(view);
  /** A link, the page's address or `:target` named this part, or something in it. */
  const isTarget = (part: HTMLElement): boolean => part.matches?.(":target") === true || part.querySelector?.(":target") != null;
  /** The screen was moved in the frame at `time`: whatever was let come in that frame, before this was known, is there at once. */
  function markMoved(time: number): void {
    moved.at = time;
    const later = moved.undo.filter((one) => one.time !== time);
    for (const one of moved.undo) if (one.time === time) one.run();
    moved.undo = later;
  }
  /** A part let come in at `time`, or left to dwell, that is not yet known to be moved to. */
  function undoable(time: number, part: HTMLElement): void {
    moved.undo = moved.undo.filter((one) => one.time === time);
    moved.undo.push({ time, run: () => now(part) });
  }
  /** Where the screen ends. Only its top is stretched, so the bottom of the observer's root is the bottom of the screen. */
  const heightOf = (entry: IntersectionObserverEntry): number => entry.rootBounds?.bottom || view.innerHeight;

  function release(part: HTMLElement): void {
    if (!phases.has(part)) return;
    phases.delete(part);
    entered.delete(part);
    clearTimeout(dwelling.get(part));
    dwelling.delete(part);
    edge.unobserve(part);
    line.unobserve(part);
  }
  function watch(part: HTMLElement): void {
    if (signal.aborted || part.nodeType !== 1 || seen.has(part)) return;
    seen.add(part);
    phases.set(part, "new");
    edge.observe(part);
    line.observe(part);
  }
  function now(part: HTMLElement): void {
    release(part);
    hooks.now(part);
  }
  function arrive(arriving: readonly Arrival[]): void {
    for (const { part } of arriving) release(part);
    hooks.arrive(arriving);
  }
  function showWaiting(): void {
    for (const [part, phase] of [...phases]) {
      if (phase === "waiting") now(part);
      else release(part);
    }
  }

  function onEdge(entries: readonly IntersectionObserverEntry[]): void {
    if (signal.aborted) return;
    const arriving: Arrival[] = [];
    // The whole report first: parts that were jumped over or to say that the screen moved, whatever order they come in
    for (const entry of entries) {
      const part = entry.target as HTMLElement;
      if (phases.get(part) === "waiting" && entry.isIntersecting && entry.boundingClientRect.top < heightOf(entry) * (1 - LINE)) markMoved(entry.time);
    }
    for (const entry of entries) {
      const part = entry.target as HTMLElement;
      const phase = phases.get(part);
      const box = entry.boundingClientRect;
      if (phase === "new") {
        if (!entry.isIntersecting && box.height > 0 && box.top >= heightOf(entry) && !hooks.motion.reduced) {
          phases.set(part, "waiting");
          hooks.wait(part);
        } else release(part);
        continue;
      }
      if (phase !== "waiting") continue;
      if (!entry.isIntersecting) {
        // carried from below to above the screen, or to the side, while it waited: nobody will see it come, so it is there now
        if (box.top < heightOf(entry)) {
          now(part);
          continue;
        }
        entered.delete(part);
        clearTimeout(dwelling.get(part));
        continue;
      }
      // It came into view already past the line: it was jumped to and is simply there.
      if (box.top < heightOf(entry) * (1 - LINE)) {
        now(part);
        continue;
      }
      // Not seen coming, and the screen moved in the same report or a link named it (the foot of the page, which no line is
      // above): it is simply there, like the part that was jumped to.
      if ((moved.at !== undefined && entry.time === moved.at) || isTarget(part)) {
        now(part);
        continue;
      }
      // Whole in view in one go (a short part, a quick flick, the foot of the page): it arrives now.
      if (entry.intersectionRect.height >= box.height - 0.5) {
        arriving.push({ part, box });
        undoable(entry.time, part);
        continue;
      }
      undoable(entry.time, part);
      entered.add(part);
      clearTimeout(dwelling.get(part));
      // In view and never reaching the line (the very end of a page): it arrives after a moment anyway.
      dwelling.set(part, setTimeout(() => phases.get(part) === "waiting" && arrive([{ part, box }]), DWELL_MS));
    }
    if (arriving.length > 0) arrive(arriving);
  }

  function onLine(entries: readonly IntersectionObserverEntry[]): void {
    if (signal.aborted) return;
    const arriving: Arrival[] = [];
    for (const entry of entries) {
      const part = entry.target as HTMLElement;
      if (phases.get(part) !== "waiting" || !entry.isIntersecting) continue;
      // Past the line without having been seen at the bottom edge: it was jumped to. The two observers report the same frame
      // in either order, so this one decides the way the edge would.
      if (entered.has(part)) arriving.push({ part, box: entry.boundingClientRect });
      else {
        markMoved(entry.time);
        now(part);
      }
    }
    if (arriving.length > 0) arrive(arriving);
  }

  // reached by the keyboard while waiting (the stylesheet of a piece may show it already; this tells the caller)
  view.document.addEventListener(
    "focusin",
    (event) => {
      // the path says it also when the focus is inside an open shadow tree in the part, where the target is the host's own
      const path = event.composedPath?.() ?? [];
      const target = event.target as Node | null;
      for (const [part, phase] of [...phases]) {
        if (phase === "waiting" && (path.length > 0 ? path.includes(part) : target !== null && part.contains(target))) now(part);
      }
    },
    { signal },
  );
  // stillness asked for while the page is open: nothing that waits is made to wait any longer
  hooks.motion.onChange((reduced) => reduced && showWaiting());

  signal.addEventListener("abort", () => {
    edge.disconnect();
    line.disconnect();
    showWaiting();
  });
  return { watch, release };
}
