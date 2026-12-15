import { createSprings } from "../../behaviours/springs.ts";
import type { PieceContext } from "../../core/runtime/index.ts";
import { springs } from "../../tokens/motion.ts";
import { FOOT, put } from "../../behaviours/chart-base/stage.ts";

/** A bar at rest, in px: its sides from the start, its two ends from the foot of the drawing, and which of them is its value. */
export interface Mark {
  readonly id: string;
  readonly start: number;
  readonly end: number;
  readonly low: number;
  readonly high: number;
  readonly value: number;
}

/** So long on one bar and the hand rests there: the line comes. On a quick way along the bars there is none. */
const RESTS_MS = 160;
/** So long and the bar has been read: the next one is compared with it. */
const READ_MS = 350;
/** And so long and the line has said what it had to say. */
const SAID_MS = 1400;

/** The bar that is read, for what lies on it. */
interface Bar {
  /** Where its number stands, if it is inside. The line leaves that out. */
  figures(): { readonly low: number; readonly high: number } | null;
  /** Gives a line at this height on it its ink. */
  tint(ink: HTMLElement, height: number): void;
}

/** A line, and the part of it that lies on the bar that is read. */
export interface Parts {
  readonly line: HTMLElement;
  readonly ink: HTMLElement;
}

export interface Level {
  /** Another bar is read, or none. */
  go(next: Mark | null): void;
  /** The bars stand somewhere else now: no line, and this one is read. */
  begin(mark: Mark | null): void;
}

/**
 * The bar that was read last leaves its height behind: once the hand rests on another one, a fine line runs there from its end, and
 * goes by itself after a moment. What stands over the line is more, what is missing up to it is less. It runs behind the bars between
 * them and over the one that is read. The two pairs take turns, so that one can still go while the other comes.
 */
export function createLevel(context: Pick<PieceContext<object>, "root" | "motion" | "signal">, pairs: readonly [Parts, Parts], on: Bar): Level {
  let [now, other] = pairs;
  /** The last bar that was read, and the one that the line comes from. */
  let last: Mark | null = null;
  let from: Mark | null = null;
  let read: Mark | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const moving = createSprings(context, { tip: 0 }, draw);
  context.signal.addEventListener("abort", () => clearTimeout(timer));

  function lay(part: HTMLElement, start: number, end: number): void {
    put(part, "--xpui-bar-chart-level-x", start);
    put(part, "--xpui-bar-chart-level-y", FOOT + Math.round(from!.value) - (from!.value > from!.low ? 1 : 0));
    put(part, "--xpui-bar-chart-level-long", Math.max(0, end - start), "");
  }

  function draw({ tip }: { readonly tip: number }): void {
    if (!from || !read) return;
    const [start, end] = tip > from.end ? [from.end, tip] : [Math.min(tip, from.start), from.start];
    lay(now.line, start, end);
    lay(now.ink, Math.max(start, read.start), Math.min(end, read.end));
  }

  function show(): void {
    if (!last || !read || last.id === read.id) return;
    from = last;
    [now, other] = [other, now];
    const isAfter = read.start >= from.end;
    moving.set({ tip: isAfter ? from.end : from.start });
    const figures = on.figures();
    const isOver = from.value > read.low + 1 && from.value < read.high - 1;
    on.tint(now.ink, from.value);
    now.line.classList.toggle("xpui-is-shown", true);
    now.ink.classList.toggle("xpui-is-shown", isOver && (!figures || from.value < figures.low || from.value > figures.high));
    moving.to({ tip: isAfter ? read.end : read.start }, springs.turn);
  }

  /** It stays where it is while it fades. */
  function leave(): void {
    from = null;
    for (const part of [now.line, now.ink]) part.classList.toggle("xpui-is-shown", false);
  }

  function wait(): void {
    clearTimeout(timer);
    if (!read) return;
    const then = (after: number, what: () => void): void => void (timer = setTimeout(what, after));
    then(RESTS_MS, () => {
      show();
      then(READ_MS - RESTS_MS, () => {
        last = read;
        then(SAID_MS - READ_MS, leave);
      });
    });
  }

  return {
    go(next) {
      leave();
      read = next;
      if (!next) last = null;
      wait();
    },
    begin(mark) {
      leave();
      last = null;
      read = mark;
      wait();
    },
  };
}
