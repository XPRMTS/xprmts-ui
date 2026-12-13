import type { Demo, DemoFor } from "../../core/demo.ts";
import type { mount } from "./steps.ts";

type Steps = ReturnType<typeof mount>;

export const demo: Demo<Steps> = {
  answer: { none: "The step changes as soon as you press Next or go back." },
  async play(steps, { wait }) {
    steps.preview(3);
    await wait(1200);
    steps.preview();
    await wait(1000);
  },
  connect: `// In a module after the script for Steps
const steps = XPUI.steps.mount(document.querySelector(".xpui-steps"));

steps.root.addEventListener("xpui-steps-change", ({ detail }) => {
  showStep(detail.step); // your own work
});`,
  rest: (steps) => steps.preview(),
};

export const demoFor: DemoFor<Steps> = ({ missing }) => missing
  ? { ...demo, play: { none: "The address needs a ZIP code before you can go on." } }
  : demo;
