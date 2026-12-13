import type { Demo, DemoFor, Stage } from "../../core/demo.ts";
import type { mount } from "./changing-label.ts";

type ChangingLabel = ReturnType<typeof mount>;

const first = (label: ChangingLabel): void => label.set(label.root.querySelector(".xpui-changing-label__sizer")!.firstElementChild!.textContent!);

async function say(label: ChangingLabel, { wait }: Stage, lines: readonly string[]): Promise<void> {
  for (const line of lines) {
    label.set(line);
    await wait(1100);
  }
}

export const demo: Demo<ChangingLabel> = {
  answer: {
    on: "click",
    endings: { Saved: (label, stage) => say(label, stage, ["Saving changes", "Saved changes"]) },
    fails: { none: "It says whatever it is told, good news or bad." },
  },
  play: (label, stage) => say(label, stage, ["Saving changes", "Saved changes", "Save changes"]),
  connect: `// in a <script type="module">, so that it runs after the label's own script
const label = XPUI.changingLabel.mount(document.querySelector(".xpui-changing-label"));

label.root.addEventListener("click", async () => {
  label.set("Saving changes");
  await save(); // your own work
  label.set("Saved changes");
});`,
  rest: first,
};

/** In place of `demo` in a text: nobody presses it there. */
export const inText: Demo<ChangingLabel> = {
  answer: { none: "It only says something: nobody can press it." },
  play: (label, stage) => say(label, stage, ["3 files chosen", "12 files chosen", "2 files chosen"]),
  connect: `// in a <script type="module">, so that it runs after the label's own script
const label = XPUI.changingLabel.mount(document.querySelector(".xpui-changing-label"));

choose("plan.pdf"); // your own work
label.set("3 files chosen"); // whenever it has changed`,
  rest: first,
};

export const demoFor: DemoFor<ChangingLabel> = (values) => (values.in === "text" ? inText : demo);
