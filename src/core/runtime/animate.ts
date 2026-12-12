import { springMotion, type Spring, type SpringStart, type SpringState } from "../spring.ts";
import { everyFrame } from "./frames.ts";

export interface SpringRun extends SpringStart {
  readonly signal: AbortSignal;
  onFrame(value: number): void;
  onRest?(): void;
}

/**
 * Moves a value on a spring. `stop` hands back where it was and how fast it was going: start the next run from that and
 * a thing caught in flight never jumps.
 */
export function animateSpring(spring: Spring, run: SpringRun): { stop(): SpringState } {
  const at = springMotion(spring, run);
  let stopped = false;
  let seconds = 0;
  let state = at(0);
  everyFrame((step) => {
    if (stopped) return false;
    seconds += step;
    state = at(seconds);
    run.onFrame(state.value);
    if (stopped || run.signal.aborted) return false; // onFrame may have ended it: then it never came to rest
    if (state.done) run.onRest?.();
    return !state.done;
  }, run.signal);
  return {
    stop() {
      stopped = true;
      return state;
    },
  };
}
