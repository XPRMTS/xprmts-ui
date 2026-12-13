import type { Demo } from "../../core/demo.ts";
import type { mount } from "./toggle-button.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "Each button shows its own state." },
  play: { none: "Only you can change an editor setting." },
  connect: `const editor = document.querySelector(".xpui-toggle-button");
editor.addEventListener("change", ({ target }) => {
  applySetting(target.value, target.getAttribute("aria-pressed") === "true"); // your own work
});`,
  rest() {},
};
