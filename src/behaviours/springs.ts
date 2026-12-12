import { everyFrame, type PieceContext } from "../core/runtime/index.ts";
import { springMotion, type Spring, type SpringState } from "../core/spring.ts";

type Numbers<Name extends string> = Readonly<Record<Name, number>>;

export interface Springs<Name extends string> {
  /** Where they all are at this moment. */
  readonly now: Numbers<Name>;
  /** Sends values off from where they are, at the speed they have. The ones left out carry on as they were. */
  to(targets: Partial<Numbers<Name>>, spring: Spring): void;
  /** Puts values somewhere without a movement: a thing that begins under the pointer begins there. */
  set(values: Partial<Numbers<Name>>): void;
}

/**
 * The numbers a piece is drawn from, each on its own spring, all on one ticker that runs only while one of them moves.
 * Asked for less movement, everything lands at once, and so does what was on its way when that was asked.
 */
export function createSprings<Name extends string>(
  { motion, signal }: Pick<PieceContext<object>, "motion" | "signal">,
  start: Numbers<Name>,
  draw: (now: Numbers<Name>) => void,
): Springs<Name> {
  const now: Record<Name, number> = { ...start };
  const runs = new Map<Name, { seconds: number; state: SpringState; readonly target: number; readonly at: (seconds: number) => SpringState }>();
  let ticking = false;

  function step(seconds: number): boolean {
    for (const [name, run] of runs) {
      run.seconds += seconds;
      run.state = run.at(run.seconds);
      now[name] = run.state.value;
      if (run.state.done) runs.delete(name);
    }
    draw(now);
    return (ticking = runs.size > 0);
  }

  function land(): void {
    if (runs.size === 0) return;
    for (const [name, { target }] of runs) now[name] = target;
    runs.clear();
    draw(now);
  }
  motion.onChange((reduced) => reduced && land());

  return {
    now,
    set(values) {
      for (const name of Object.keys(values) as Name[]) runs.delete(name);
      Object.assign(now, values);
      draw(now);
    },
    to(targets, spring) {
      for (const [name, target] of Object.entries(targets) as [Name, number][]) {
        const velocity = runs.get(name)?.state.velocity ?? 0;
        if (now[name] === target && velocity === 0) {
          runs.delete(name);
          continue;
        }
        const at = springMotion(spring, { from: now[name], to: target, velocity });
        runs.set(name, { seconds: 0, state: at(0), target, at });
      }
      if (motion.reduced) return land();
      if (ticking || runs.size === 0) return;
      ticking = true;
      everyFrame(step, signal);
    },
  };
}
