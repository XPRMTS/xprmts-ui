import type { Demo } from "../../core/demo.ts";
import type { mount } from "./time-picker.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "Nothing to say back: the piece answers by itself the moment a time is picked." },
  // the light goes with the open hour, as it does for a hand
  async play(picker, { wait }) {
    for (const [time, ms] of [["09:30", 1300], ["14:00", 1300], ["18:30", 1500]] as const) {
      picker.set(time);
      await wait(ms);
    }
    picker.reset();
    await wait(600);
  },
  connect: `// in a <script type="module">, so that it runs after the time picker's own script.
// In a form it needs no line: the time is sent as name="time", such as 18:30
const picker = XPUI.timePicker.mount(document.querySelector(".xpui-time-picker"));
const status = document.querySelector("#status"); // <p id="status" role="status"></p>

picker.root.addEventListener("change", () => {
  status.textContent = picker.get() || "No time"; // "18:30"
});`,
  rest: (picker) => picker.reset(),
};
