import type { Demo } from "../../core/demo.ts";
import type { mount } from "./number-pad.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The pad confirms the quantity as soon as you press Enter." },
  play: { none: "Only you enter a quantity." },
  connect: `// In a module after the number pad script
const pad = document.querySelector(".xpui-number-pad");
const total = document.querySelector("#total"); // <p id="total" role="status"></p>
pad.addEventListener("xpui-number-pad-enter", (event) => {
  if (!total) return;
  event.preventDefault();
  total.textContent = "Total " + event.detail.value;
});`,
  rest() {},
};
