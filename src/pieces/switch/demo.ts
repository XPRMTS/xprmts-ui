import type { Demo, Scene } from "../../core/demo.ts";
import type { mount } from "./switch.ts";

type Switch = ReturnType<typeof mount>;

/** The sample has nothing to turn on, so it waits. */
const WORK_MS = 1400;

const work: Scene<Switch> = async ({ until }, { wait }) => {
  const answer = wait(WORK_MS);
  until(answer);
  await answer;
};

const refuse: Scene<Switch> = async ({ until }, { wait }) => {
  const answer = wait(WORK_MS).then(() => {
    throw new Error("no answer");
  });
  until(answer);
  await answer.catch(() => {});
};

/** How it stood before it played. */
const before = new WeakMap<HTMLElement, boolean>();
const inputOf = ({ root }: Switch): HTMLInputElement => root.querySelector<HTMLInputElement>("input")!;

export const demo: Demo<Switch> = {
  answer: { on: "change", endings: { "It works": work, "It fails": refuse }, fails: "It fails" },
  /** Turned the other way, and back again. */
  async play(copy, stage) {
    const input = inputOf(copy);
    before.set(copy.root, input.checked);
    for (let i = 0; i < 2; i++) {
      input.checked = !input.checked;
      await work(copy, stage);
      await stage.wait(1100);
    }
  },
  connect: `// in a <script type="module">, so that it runs after the switch's own script
const backup = XPUI.switch.mount(document.querySelector(".xpui-switch"));

backup.root.addEventListener("change", ({ target }) => {
  const answer = save(target.checked); // your own work
  backup.until(answer); // a promise: done when it is, and back again if it fails
});`,
  rest(copy) {
    copy.reset(); // nothing is under way any more
    const was = before.get(copy.root);
    before.delete(copy.root);
    if (was === undefined || was === inputOf(copy).checked) return;
    inputOf(copy).checked = was;
    copy.until(Promise.resolve());
  },
};
