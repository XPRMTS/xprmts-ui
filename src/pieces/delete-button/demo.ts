import type { Demo, Scene } from "../../core/demo.ts";
import type { mount } from "./delete-button.ts";

type DeleteButton = ReturnType<typeof mount>;

/** Deleting the sample takes no time, so it goes at once. Where it is refused, the work is to be seen first. */
const WORK_MS = 1400;

const remove: Scene<DeleteButton> = async (button, { wait }) => {
  button.done();
  await wait(250);
};

const refuse: Scene<DeleteButton> = async (button, { wait }) => {
  button.setWorking(true);
  await wait(WORK_MS);
  button.fail();
};

export const demo: Demo<DeleteButton> = {
  answer: { on: "click", endings: { Deleted: remove, "Try again": refuse }, fails: "Try again" },
  play: { none: "It asks before it deletes, and only someone who presses it should be asked." },
  connect: `// in a <script type="module">, so that it runs after the button's own script
const button = XPUI.deleteButton.mount(document.querySelector(".xpui-delete-button"));
const status = document.querySelector("#status"); // <p id="status" role="status"></p>

// comes only with the second press: the first one asks
button.root.addEventListener("click", async () => {
  button.setWorking(true);
  status.textContent = "";
  try {
    await remove(); // your own work
    button.done();
    status.textContent = "Deleted"; // for a screen reader
  } catch {
    button.fail();
    status.textContent = "That did not work. Nothing was deleted.";
  }
});`,
  rest: (button) => button.reset(),
};
