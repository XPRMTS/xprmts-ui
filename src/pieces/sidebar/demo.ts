import type { Demo } from "../../core/demo.ts";
import type { mount } from "./sidebar.ts";

type Sidebar = ReturnType<typeof mount>;
const before = new WeakMap<Sidebar, boolean>();

export const demo: Demo<Sidebar> = {
  answer: { none: "The links work on their own, and the page can remember the fold." },
  async play(sidebar, { wait }) {
    before.set(sidebar, sidebar.folded);
    sidebar.setFolded(!sidebar.folded);
    await wait(1050);
    sidebar.setFolded(!sidebar.folded);
    await wait(800);
  },
  rest(sidebar) {
    const folded = before.get(sidebar);
    if (folded !== undefined) sidebar.setFolded(folded);
    before.delete(sidebar);
  },
  connect: `const sidebar = XPUI.sidebar.mount(document.querySelector(".xpui-sidebar"));

sidebar.root.addEventListener("xpui-sidebar-here", ({ detail }) => {
  showPage(detail.href); // your own work
});
sidebar.root.addEventListener("xpui-sidebar-toggle", ({ detail }) => {
  rememberFold(detail.folded); // your own work
});`,
};
