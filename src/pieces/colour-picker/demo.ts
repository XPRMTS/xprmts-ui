import type { Demo } from "../../core/demo.ts";
import type { mount } from "./colour-picker.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The color and its contrast are the answer." },
  async play(picker, { wait }) {
    if (!picker.untouched) return;
    const from = picker.hue();
    const to = from > 180 ? 115 : 240;
    await wait(2400, t => picker.turn(from + (to - from) * Math.sin(Math.PI * t) ** 2));
    await wait(700);
  },
  rest: picker => { if (picker.untouched) picker.reset(); },
  connect: `// In a module after the picker's script
const picker = XPUI.colourPicker.mount(document.querySelector(".xpui-colour-picker"));
picker.root.addEventListener("xpui-colour-picker-change", ({ detail }) => {
  setTextColour(detail.value); // your own work
});`,
};
