import type { Demo, Scene } from "../../../../src/core/demo.ts";
import type { mount } from "./lamp.ts";

type Lamp = ReturnType<typeof mount>;

/** The sample has no wire to a real light, so it waits. */
const WORK_MS = 600;

const lights: Scene<Lamp> = async (lamp, { wait }) => {
  lamp.set(true); // the press has done that already, and it stays so
  await wait(WORK_MS);
};

const staysDark: Scene<Lamp> = async (lamp, stage) => {
  await lights(lamp, stage);
  lamp.set(false);
  await stage.wait(WORK_MS);
};

export const demo: Demo<Lamp> = {
  answer: { on: "click", endings: { "It lights": lights, "It stays dark": staysDark }, fails: "It stays dark" },
  /** The light comes up, and goes out again. */
  async play(lamp, { wait }) {
    lamp.set(true);
    await wait(1600);
    lamp.set(false);
    await wait(WORK_MS);
  },
  connect: `// in a <script type="module">, so that it runs after the lamp's own script
const lamp = XPUI.lamp.mount(document.querySelector(".xpui-lamp"));
const button = lamp.root.querySelector("button");
const status = document.querySelector("#status"); // <p id="status" role="status"></p>

button.addEventListener("click", async () => {
  const isOn = button.getAttribute("aria-pressed") === "true"; // the press has changed it already
  try {
    await switchLight(isOn); // your own work
    status.textContent = isOn ? "The light is on" : "The light is off";
  } catch {
    lamp.set(!isOn);
    status.textContent = "That did not work.";
  }
});`,
  rest: (lamp) => lamp.set(false),
};
