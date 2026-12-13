import { everyFrame, type PieceContext } from "../core/runtime/index.ts";
import { springMotion, type Spring, type SpringState } from "../core/spring.ts";
import { times } from "../tokens/motion.ts";

type Numbers<Name extends string> = Readonly<Record<Name, number>>;

export interface Springs<Name extends string> {
  /** Where they all are at this moment. */
  readonly now: Numbers<Name>;
  /**
   * Sends values off from where they are, at the speed they have. The ones left out carry on as they were. `px` says how many
   * pixels one unit of a value stands for: then it runs until less than half a pixel is left (`px` in core/spring.ts).
   */
  to(targets: Partial<Numbers<Name>>, spring: Spring, px?: Partial<Numbers<Name>>): void;
  /** Puts values somewhere without a movement: a thing that begins under the pointer begins there. */
  set(values: Partial<Numbers<Name>>): void;
}

/** A time, or a product of one: `200ms`, `.2s`, `.2s * 2`. */
const FACTOR = String.raw`(\d*\.?\d+(?:e[+-]?\d+)?)(ms|s)?`;
const PRODUCT = new RegExp(`^${FACTOR}(?:\\s*[*/]\\s*${FACTOR})*$`, "i");

/**
 * The milliseconds of a time token, read from a page. A custom property reaches a script as it was written, and a build tool
 * that minifies CSS writes `200ms` as `.2s`. A calc() that multiplies or divides is worked out. One that adds is not: it
 * counts as no answer, and so does anything that is not a time.
 */
export function millisecondsOf(text: string): number | undefined {
  const sum = text.trim().replace(/^calc\(\s*(.*?)\s*\)$/is, "$1");
  if (!PRODUCT.test(sum)) return undefined;
  let product = 1;
  let units = 0;
  for (const [, sign, amount, unit] of sum.matchAll(new RegExp(String.raw`([*/]?)\s*${FACTOR}`, "gi"))) {
    const factor = Number(amount) * (unit?.toLowerCase() === "s" ? 1000 : 1);
    product = sign === "/" ? product / factor : product * factor;
    if (unit) units++;
  }
  return units === 1 && Number.isFinite(product) ? product : undefined;
}

/** As good as no time at all, and still a number to divide by. */
const AT_ONCE = 0.01;

/** How fast the page wants things: 2 where someone has halved the `--xpui-time-` tokens. */
function paceOf(root: HTMLElement | undefined): number {
  const asked = root?.ownerDocument.defaultView?.getComputedStyle?.(root).getPropertyValue?.("--xpui-time-micro");
  return times.micro / Math.max(AT_ONCE, millisecondsOf(asked ?? "") ?? times.micro);
}

/** A share of nothing is no number. It would never arrive, and everything after it would start from there: it is left out. */
const finite = <Name extends string>(values: Partial<Numbers<Name>>): [Name, number][] =>
  (Object.entries(values) as [Name, number][]).filter(([, value]) => Number.isFinite(value));

/**
 * The numbers a piece is drawn from, each on its own spring, all on one ticker that runs only while one of them moves.
 * Asked for less movement, everything lands at once, and so does what was on its way when that was asked. With a `root` they
 * follow the page's speed, read when a movement starts. A value that is not a finite number is left out, and starts as 0.
 */
export function createSprings<Name extends string>(
  { root, motion, signal }: Pick<PieceContext<object>, "motion" | "signal"> & Partial<Pick<PieceContext<object>, "root">>,
  start: Numbers<Name>,
  draw: (now: Numbers<Name>) => void,
): Springs<Name> {
  const now = Object.fromEntries(Object.entries<number>(start).map(([name, value]) => [name, Number.isFinite(value) ? value : 0])) as Record<Name, number>;
  const runs = new Map<Name, { seconds: number; state: SpringState; readonly target: number; readonly at: (seconds: number) => SpringState }>();
  let ticking = false;
  let landing = false;
  let again = false;
  let pace = 1;

  function step(seconds: number): boolean {
    for (const [name, run] of runs) {
      run.seconds += seconds * pace;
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
    if (landing) return void (again = true); // `draw` itself sent something off: that is there now, and drawn below
    landing = true;
    try {
      draw(now);
      if (again) draw(now);
    } finally {
      landing = again = false;
    }
  }
  motion.onChange((reduced) => reduced && land());

  return {
    now,
    set(values) {
      for (const [name, value] of finite(values)) {
        runs.delete(name);
        now[name] = value;
      }
      draw(now);
    },
    to(targets, spring, px = {}) {
      for (const [name, target] of finite(targets)) {
        const velocity = runs.get(name)?.state.velocity ?? 0;
        if (now[name] === target && velocity === 0) {
          runs.delete(name);
          continue;
        }
        const at = springMotion(spring, { from: now[name], to: target, velocity, px: px[name] });
        runs.set(name, { seconds: 0, state: at(0), target, at });
      }
      if (motion.reduced) return land();
      if (ticking || runs.size === 0) return;
      pace = paceOf(root);
      ticking = true;
      try {
        everyFrame(step, signal);
      } catch (error) {
        ticking = false; // or nothing here would ever move again
        throw error;
      }
    },
  };
}
