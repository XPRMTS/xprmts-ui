import type { Demo } from "../../core/demo.ts";
import type { mount } from "./popover.ts";

type Popover = ReturnType<typeof mount>;

/** Only a panel that stands open on the page moves by itself. The other one would open over what somebody is reading. */
const standsOpen = ({ root }: Popover): boolean => root.getAttribute("data-xpui-stands") === "true";

export const demo: Demo<Popover> = {
  answer: { none: "It opens, copies and closes by itself, and needs no word back from the page." },
  async play(popover, { wait }) {
    if (!standsOpen(popover)) return;
    popover.close();
    await wait(900);
    popover.open();
    await wait(600);
  },
  connect: `// in a <script type="module">, so that it runs after the popover's own script
const popover = XPUI.popover.mount(document.querySelector(".xpui-popover"));

popover.root.addEventListener("xpui-popover-toggle", ({ detail }) => {
  if (detail.open) showLatest(); // your own work, so that what is inside is up to date
});`,
  rest(popover) {
    if (!standsOpen(popover)) return popover.close();
    if (popover.root.querySelector(".xpui-popover__panel[popover]")) popover.close(); // it is over the page: back to its place
    popover.open();
  },
};
