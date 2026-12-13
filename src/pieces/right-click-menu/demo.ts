import type { Demo } from "../../core/demo.ts";
import type { mount } from "./right-click-menu.ts";

type Files = ReturnType<typeof mount>;

export const demo: Demo<Files> = {
  answer: { none: "It says which choice and which file, and needs no word back from the page." },
  play: { none: "It opens only where somebody points, and would cover what they are reading." },
  connect: `// in a <script type="module">, so that it runs after the piece's own script
const files = XPUI.rightClickMenu.mount(document.querySelector(".xpui-right-click-menu"));

files.root.addEventListener("xpui-right-click-menu-choose", ({ detail }) => {
  if (detail.value === "rename") rename(detail.file); // your own work. The menu is closing, and the focus is back on the file
});`,
  rest: (files) => files.close(),
};
