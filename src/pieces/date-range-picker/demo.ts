import type { Demo, DemoFor } from "../../core/demo.ts";
import type { mount } from "./date-range-picker.ts";

type Picker = ReturnType<typeof mount>;

const connect = `// in a <script type="module">, so that it runs after the picker's own script
const picker = XPUI.dateRangePicker.mount(document.querySelector(".xpui-date-range-picker"));

picker.root.addEventListener("xpui-date-range-picker-change", ({ detail }) => {
  showPrice(detail.start, detail.end, detail.nights); // your own work: detail has start, end ("2026-12-24"), nights and days
});
// the form sends the two days itself, as hidden fields named like the two fields`;

/** Nothing plays by itself: days that change without anyone touching them would look like a fault. */
export const demo: Demo<Picker> = {
  answer: { none: "It tells the page the days that were chosen, and needs no word back." },
  play: { none: "It moves only when someone pulls, presses or types a day." },
  connect,
  rest: () => {},
};

export const demoFor: DemoFor<Picker> = () => demo;
