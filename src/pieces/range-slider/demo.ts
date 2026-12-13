import type { Demo } from "../../core/demo.ts";
import type { mount } from "./range-slider.ts";

type Slider = ReturnType<typeof mount>;
const before = new WeakMap<Slider, number>();

export const demo: Demo<Slider> = {
  answer: { none: "The numbers show the range. The form sends both." },
  async play(copy, { wait }) {
    const { from, to } = copy.value();
    before.set(copy, from);
    const by = 100 - to > from ? 100 - to : -from;
    await wait(900, (t) => copy.move(from + by * (1 - Math.cos(Math.PI * t)) / 2));
    await wait(480);
    await wait(900, (t) => copy.move(from + by * (1 + Math.cos(Math.PI * t)) / 2));
    await wait(360);
  },
  rest(copy) {
    const start = before.get(copy);
    if (start !== undefined) copy.move(start);
    before.delete(copy);
  },
  connect: `const range = XPUI.rangeSlider.mount(document.querySelector(".xpui-range-slider"));
range.root.addEventListener("xpui-range-slider-change", ({ detail }) => {
  save(detail.from, detail.to); // your own work
});`,
};
