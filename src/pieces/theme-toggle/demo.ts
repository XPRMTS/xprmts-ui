import type { Demo } from "../../core/demo.ts";
import type { mount } from "./theme-toggle.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "It changes the page by itself, and the same button changes it back." },
  play: { none: "It would change the whole page for someone who asked for nothing." },
  connect: `// in a <script type="module">. The piece keeps nothing itself: the page remembers
const toggle = XPUI.themeToggle.mount(document.querySelector(".xpui-theme-toggle"));

toggle.root.addEventListener("xpui-theme-toggle-change", ({ detail }) => {
  remember(detail.theme); // your own work: "light", "dark" or "system"
});`,
  rest() {},
};
