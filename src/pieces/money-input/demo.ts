import type { Demo } from "../../core/demo.ts";
import type { mount } from "./money-input.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The form sends the amount with a point and two decimal places, or whole units for yen." },
  play: async (field, { wait }) => {
    const yen = field.root.getAttribute("data-xpui-currency") === "jpy";
    for (const text of yen ? ["1", "12", "123", "1234", "12345"] : ["1", "12", "123", "1234", "1234.5", "1234.56"]) {
      field.set(text);
      await wait(260);
    }
    await wait(900);
  },
  connect: `const field = XPUI.moneyInput.mount(document.querySelector(".xpui-money-input"));

field.root.addEventListener("xpui-money-input-change", ({ detail }) => {
  updateTotal(detail.value); // your own work
});`,
  rest: (field) => field.reset(),
};
