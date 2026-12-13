import type { Demo, Scene } from "../../core/demo.ts";
import type { mount } from "./error-signal.ts";

type Form = ReturnType<typeof mount>;

/** The sample knows nobody, so it waits. */
const WORK_MS = 1200;

const sent: Scene<Form> = async (form, { wait }) => {
  form.setWorking(true);
  await wait(WORK_MS);
  form.done();
};

const ranOut: Scene<Form> = async (form, { wait }) => {
  form.setWorking(true);
  await wait(WORK_MS);
  form.fail("code", "That code ran out. Ask for a new one.");
};

export const demo: Demo<Form> = {
  answer: { on: "submit", endings: { Sent: sent, "Code ran out": ranOut }, fails: "Code ran out" },
  play: { none: "It would complain about something that nobody has typed." },
  connect: `// in a <script type="module">, so that it runs after the form's own script
const form = XPUI.errorSignal.mount(document.querySelector(".xpui-error-signal"));
const status = document.querySelector("#status"); // <p id="status" role="status"></p>

// comes only when the browser finds both fields in order. Before that the field itself dips and says what is wrong
form.root.addEventListener("submit", async (event) => {
  event.preventDefault();
  form.setWorking(true);
  status.textContent = "";
  try {
    await send(event.target); // your own work: new FormData(event.target) has "email" and "code"
    form.done();
    status.textContent = "Sent"; // for a screen reader
  } catch {
    form.fail("code", "That code ran out. Ask for a new one."); // the code dips once, and the sentence stands under it
  }
});`,
  rest: (form) => form.reset(),
};
