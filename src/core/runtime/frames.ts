/** The longest step one frame may take: a tab coming back carries on from where it was instead of jumping. */
const MAX_STEP = 0.064;

/**
 * Calls `step` once a frame with the seconds since the last one, until it returns false or the signal aborts. At rest
 * nothing runs, so an idle piece costs nothing.
 */
export function everyFrame(step: (seconds: number) => boolean, signal: AbortSignal): void {
  let last: number | undefined;
  const tick = (now: number): void => {
    if (signal.aborted) return;
    const seconds = last === undefined ? 1 / 60 : Math.min(MAX_STEP, (now - last) / 1000);
    last = now;
    if (step(seconds) && !signal.aborted) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
