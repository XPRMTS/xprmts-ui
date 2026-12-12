import type { Demo } from "../../core/demo.ts";
import type { mount } from "./menu.ts";

type Menu = ReturnType<typeof mount>;

/** Only a menu that stands open on the page moves by itself. The other one would open over what somebody is reading. */
const standsOpen = ({ root }: Menu): boolean => root.getAttribute("data-xpui-stands") === "true";

export const demo: Demo<Menu> = {
  answer: { none: "It says what was chosen, and needs no word back from the page." },
  async play(menu, { wait }) {
    if (!standsOpen(menu)) return;
    menu.close();
    await wait(900);
    menu.open();
    await wait(700);
    menu.point(menu.root.querySelectorAll(".xpui-menu__item")[1]?.getAttribute("data-xpui-value") ?? undefined);
    await wait(900);
    menu.point();
  },
  connect: `// in a <script type="module">, so that it runs after the menu's own script
const menu = XPUI.menu.mount(document.querySelector(".xpui-menu"));

menu.root.addEventListener("xpui-menu-choose", ({ detail }) => {
  if (detail.value === "rename") rename(); // your own work. The menu is closed, and the focus is on its button
});`,
  rest(menu) {
    menu.point();
    if (!standsOpen(menu)) return menu.close();
    if (menu.root.querySelector(".xpui-menu__panel[popover]")) menu.close(); // it is over the page: back to its place
    menu.open();
  },
};
