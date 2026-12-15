import type { Demo } from "../../core/demo.ts";
import type { mount } from "./number-field.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The number is the answer: the field shows it, and the form sends it." },
  // up a little, as if wound by a hand, and back
  play: async (field, { wait }) => {
    field.set(17);
    await wait(1300);
    field.set(12.5);
    await wait(1300);
  },
  connect: `// in a <script type="module">, so that it runs after the field's own script
const field = XPUI.numberField.mount(document.querySelector(".xpui-number-field"));

// in a form the field sends the plain number itself. This is only for what else has to know
field.root.addEventListener("xpui-number-field-change", ({ detail }) => {
  save(detail.value); // your own work
});`,
  rest: (field) => field.reset(),
};
