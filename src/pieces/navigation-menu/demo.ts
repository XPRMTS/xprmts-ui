import type { Demo } from "../../core/demo.ts";
import type { mount } from "./navigation-menu.ts";

type Navigation = ReturnType<typeof mount>;

/** Only one that stands open on the page moves by itself. The other one would open over what somebody is reading. */
const standsOpen = ({ root }: Navigation): boolean => root.getAttribute("data-xpui-stands") === "true";

export const demo: Demo<Navigation> = {
  answer: { none: "The line goes to the link that was pressed by itself, and the page needs to say nothing back." },
  async play(navigation, { wait }) {
    if (!standsOpen(navigation)) return;
    navigation.open(2);
    await wait(1600);
    navigation.open(1);
    await wait(700);
  },
  connect: `const navigation = document.querySelector(".xpui-navigation-menu");

// only for a site that changes its pages without loading: the line is there already
navigation.addEventListener("xpui-navigation-menu-here", ({ detail }) => {
  showPage(detail.href); // your own work
});`,
  rest(navigation) {
    if (standsOpen(navigation)) navigation.open(1);
    else navigation.close();
  },
};
