import type { Demo } from "../../core/demo.ts";
import type { mount } from "./phone-number.ts";

type Phone = ReturnType<typeof mount>;

export const demo: Demo<Phone> = {
  answer: { none: "It says the number and the country, and needs no word back from the page." },
  async play(phone, { wait }) {
    if (phone.value() !== "") return;
    for (const text of ["", "g", "ge", "ger"]) {
      phone.search(text);
      await wait(text === "" ? 900 : 260);
    }
    await wait(900);
    phone.take();
    await wait(1600);
  },
  connect: `// The form sends the whole number: +14155550132
const phone = XPUI.phoneNumber.mount(document.querySelector(".xpui-phone-number"));

phone.root.addEventListener("xpui-phone-number-country", ({ detail }) => {
  showPrices(detail.country); // your own work: "DE"
});`,
  rest: (phone) => phone.reset(),
};
