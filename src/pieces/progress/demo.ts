import type { Demo, Stage } from "../../core/demo.ts";
import { START, type mount } from "./progress.ts";

type Progress = ReturnType<typeof mount>;

const say = ({ root }: Progress, word: string): void => {
  root.setAttribute("data-xpui-action", word);
  for (const label of root.querySelectorAll(".xpui-progress__button .xpui-button__label")) label.textContent = word;
};

const before = new WeakMap<HTMLElement, number | null>();
const runs = new WeakMap<HTMLElement, { playing: boolean; prepared: number }>();
const action = (share: number | null): string => share === 1 ? "Replay" : share ? "Resume" : "Start";

async function work(copy: Progress, { wait }: Stage): Promise<void> {
  const { root } = copy;
  const { share, done } = copy.now();
  const previous = runs.get(root);
  if (previous?.playing) {
    previous.playing = false;
    copy.set(share, { paused: true });
    say(copy, "Resume");
    return;
  }

  if (!before.has(root)) before.set(root, share);
  const run = { playing: true, prepared: done ? 0 : previous?.prepared ?? 0 };
  runs.set(root, run);
  const active = (): boolean => runs.get(root) === run && run.playing;
  say(copy, "Pause");
  const start = done ? 0 : share ?? 0;
  if (!start && run.prepared < 1) {
    copy.set(null);
    const from = run.prepared;
    await wait(900 * (1 - from), (t) => { run.prepared = from + t * (1 - from); });
    if (!active()) return;
    run.prepared = 1;
  }
  copy.set(start);
  let last = start;
  await wait(8000 * (1 - start), (t) => {
    const next = Math.floor((start + (1 - start) * t) * 100) / 100;
    if (!active() || next <= last || next >= 1) return;
    copy.set(next);
    last = next;
  });
  if (!active()) return;
  runs.delete(root);
  copy.set(1);
  say(copy, "Replay");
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
    say(copy, action(before.get(copy.root) ?? null));
    copy.root.removeAttribute("data-xpui-action");
    const was = before.get(copy.root);
    before.delete(copy.root);
    if (was !== undefined) copy.set(was);
  },
};
