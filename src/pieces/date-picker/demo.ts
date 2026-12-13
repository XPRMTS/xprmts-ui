import type { Demo, DemoFor } from "../../core/demo.ts";
import type { mount } from "./date-picker.ts";

type Picker = ReturnType<typeof mount>;

const connect = `// in a <script type="module">, so that it runs after the picker's own script
const picker = XPUI.datePicker.mount(document.querySelector(".xpui-date-picker"));

picker.root.addEventListener("xpui-date-picker-change", ({ detail }) => {
  showPrice(detail.start, detail.end); // your own work: detail has start, end ("2026-12-24") and nights
});
// the form sends the days itself, as hidden fields named like the two fields`;

const rest = (picker: Picker): void => {
  if (picker.root.querySelector(".xpui-date-picker__panel[popover]")) picker.close();
};

/** Nothing plays by itself: a day that changes without anyone touching it would look like a fault. */
export const demo: Demo<Picker> = {
  answer: { none: "It tells the page the days that were chosen, and needs no word back." },
  play: { none: "It moves only when someone presses a day or types one." },
  connect,
  rest,
};

export const demoFor: DemoFor<Picker> = () => demo;
