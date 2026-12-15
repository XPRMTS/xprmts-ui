import type { Demo, Stage } from "../../core/demo.ts";
import { START, type mount } from "./progress.ts";

type Progress = ReturnType<typeof mount>;

const buttonOf = ({ root }: Progress): HTMLElement | null => root.querySelector(".xpui-progress__button .xpui-button__label");
const say = (copy: Progress, word: string): void => {
  const label = buttonOf(copy);
  if (label) label.textContent = word;
};

/** What it showed before it played. */
const before = new WeakMap<HTMLElement, number | null>();

/** The work: now a jump, now a creep, then nearly there. Each is a share, and how long it takes to get to the next. */
const WORK: readonly (readonly [number, number])[] = [[0, 500], [0.08, 900], [0.35, 700], [0.38, 1000], [0.74, 800], [0.79, 700], [0.99, 1100], [1, 2200]];

/** Where a run is. `me` is there while it runs; `next` is the step it begins with when it goes on, and is 0 for a fresh one. */
const runs = new WeakMap<HTMLElement, { me: symbol | undefined; next: number; waited: boolean }>();
const runOf = (root: HTMLElement): { me: symbol | undefined; next: number; waited: boolean } => {
  const known = runs.get(root);
  if (known) return known;
  const fresh = { me: undefined, next: 0, waited: false };
  runs.set(root, fresh);
  return fresh;
};

/** Pressed while it runs, it stops where it is and says "Go on"; pressed again, it goes on from there. At the end it says "Start again". */
async function work(copy: Progress, { wait }: Stage): Promise<void> {
  const run = runOf(copy.root);
  if (run.me) {
    run.me = undefined;
    say(copy, "Go on");
    return;
  }
  if (run.next >= WORK.length) Object.assign(run, { next: 0, waited: false });
  if (!before.has(copy.root)) before.set(copy.root, copy.now().share);
  const me = Symbol("run");
  run.me = me;
  say(copy, "Stop");
  try {
    if (!run.waited) {
      copy.set(null);
      await wait(1200);
      run.waited = true;
    }
    while (run.next < WORK.length) {
      const [share, ms] = WORK[run.next++]!;
      copy.set(share);
      await wait(ms);
    }
  } finally {
    if (run.me === me) {
      run.me = undefined;
      say(copy, run.next >= WORK.length ? "Start again" : "Go on");
    }
  }
}

export const demo: Demo<Progress> = {
  answer: { on: START, endings: { Done: work }, fails: { none: "It shows what it is told, good news or bad." } },
  /** A creep, then a jump, and back. */
  async play(copy, { wait }) {
    // "Working" and "Done" are what they are: only the example with its button moves
    if (copy.now().share === null || copy.now().done) return;
    before.set(copy.root, copy.now().share);
    const start = copy.now().share ?? 0;
    for (const [step, ms] of [[0.06, 900], [0.1, 900], [0.42, 1500]] as const) {
      copy.set(Math.min(0.95, start + step));
      await wait(ms);
    }
    copy.set(start);
    await wait(1000);
  },
  connect: `// in a <script type="module">, so that it runs after the progress's own script
const progress = XPUI.progress.mount(document.querySelector(".xpui-progress"));

// the example's button says so with this event; with a button of your own, listen to that instead
progress.root.addEventListener("xpui-progress-start", async () => {
  progress.set(0.4); // a share from 0 to 1, as often as you like. progress.set(null) where nobody knows how long it takes
  await upload(); // your own work
  progress.set(1); // the fill closes, and the words say Done
});`,
  rest(copy) {
    runs.delete(copy.root);
    say(copy, "Start");
    const was = before.get(copy.root);
    before.delete(copy.root);
    if (was !== undefined) copy.set(was);
  },
};
