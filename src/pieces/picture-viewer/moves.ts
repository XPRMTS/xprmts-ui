import { millisecondsOf } from "../../behaviours/springs.ts";
import { everyFrame, type PieceContext } from "../../core/runtime/index.ts";
import { springMotion, type Spring, type SpringState } from "../../core/spring.ts";
import { times } from "../../tokens/motion.ts";

type Values = Readonly<Record<string, number>>;

/** A step longer than two frames may carry time from before a press: see `to`. */
const LATE_S = 0.03;

export interface Moves {
  /** Where a value is. One that nobody has set is 0. */
  at(name: string): number;
  moves(name: string): boolean;
  set(values: Values): void;
  /** `px`: how many pixels one unit stands for. `speeds`: units a second, where a hand has just let go. */
  to(targets: Values, spring: Spring, how?: { readonly px?: number; readonly speeds?: Values }): void;
}

/**
 * As `createSprings`, with the two things a hand needs: a value can be let go at the hand's speed, and nothing is drawn until
 * `frame`, which may itself put values somewhere or send them off. It is called once a frame while anything moves.
 */
export function createMoves({ root, motion, signal }: PieceContext<object>, frame: () => void): Moves {
  const now = new Map<string, number>();
  const runs = new Map<string, { seconds: number; state: SpringState; readonly target: number; readonly run: (seconds: number) => SpringState }>();
  const view = root.ownerDocument.defaultView!;
  let ticking = false;
  let pace = 1;

  motion.onChange((reduced) => {
    if (!reduced || runs.size === 0) return;
    for (const [name, { target }] of runs) now.set(name, target);
    runs.clear();
    frame();
  });

  return {
    at: (name) => now.get(name) ?? 0,
    moves: (name) => runs.has(name),
    set(values) {
      for (const [name, value] of Object.entries(values)) {
        runs.delete(name);
        now.set(name, value);
      }
    },
    to(targets, spring, { px = 1, speeds = {} } = {}) {
      for (const [name, target] of Object.entries(targets)) {
        const from = now.get(name) ?? 0;
        const velocity = speeds[name] ?? runs.get(name)?.state.velocity ?? 0;
        runs.delete(name);
        if (motion.reduced || (from === target && velocity === 0)) {
          now.set(name, target);
          continue;
        }
        const run = springMotion(spring, { from, to: target, velocity, px });
        runs.set(name, { seconds: 0, state: run(0), target, run });
      }
      if (ticking || runs.size === 0) return;
      ticking = true;
      pace = times.micro / Math.max(0.01, millisecondsOf(view.getComputedStyle(root).getPropertyValue("--xpui-time-micro")) ?? times.micro);
      // a frame's time is when it began. Opening a dialog over a long page holds up the first one, which then carries a time from
      // before the press, and the next would make up for all of it at once: a step is never longer than what has really passed
      let real = performance.now();
      everyFrame((frameStep) => {
        const clock = performance.now();
        const step = frameStep > LATE_S ? Math.min(frameStep, Math.max(0, clock - real) / 1000) : frameStep;
        real = clock;
        for (const [name, run] of runs) {
          run.seconds += step * pace;
          run.state = run.run(run.seconds);
          now.set(name, run.state.value);
          if (run.state.done) runs.delete(name);
        }
        frame();
        return (ticking = runs.size > 0);
      }, signal);
    },
  };
}
