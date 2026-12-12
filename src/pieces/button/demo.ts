import type { Demo, Scene } from "../../core/demo.ts";
import type { mount } from "./button.ts";

type Button = ReturnType<typeof mount>;

/** The sample has no work to do, so it waits, and shows how much of the wait is over. */
const WORK_MS = 1800;

const save: Scene<Button> = async (button, { wait }) => {
  button.setWorking(true, 0);
  await wait(WORK_MS, (share) => button.setWorking(true, share));
  button.done();
};

/** Breaks off halfway. */
const fail: Scene<Button> = async (button, { wait }) => {
  button.setWorking(true, 0);
  await wait(WORK_MS / 2, (share) => button.setWorking(true, share / 2));
  button.fail();
};

export const demo: Demo<Button> = {
  answer: { on: "click", endings: { Saved: save, "Try again": fail } },
  async play(button, stage) {
    await save(button, stage);
    await stage.wait(1700); // "Saved" stays a moment and closes by itself
  },
  connect: `import { mount } from "./xpui-button.js";

const button = mount(document.querySelector(".xpui-button"));
const status = document.querySelector("#status"); // <p id="status" role="status"></p>

button.root.addEventListener("click", async () => {
  button.setWorking(true); // or setWorking(true, 0.4) when you know how far it is
  status.textContent = "";
  try {
    await save(); // your own work
    button.done();
    status.textContent = "Saved"; // for a screen reader
  } catch {
    button.fail();
    status.textContent = "That did not work.";
  }
});`,
  rest: (button) => button.reset(),
};
