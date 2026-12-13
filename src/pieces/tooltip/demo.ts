import type { Demo } from "../../core/demo.ts";
import type { mount } from "./tooltip.ts";

type Tooltip = ReturnType<typeof mount>;

/** Only one that stands open on the page moves by itself. The other one would come over what somebody is reading. */
const standsOpen = ({ root }: Tooltip): boolean => root.getAttribute("data-xpui-stands") === "true";
const valueAt = ({ root }: Tooltip, i: number): string | undefined => root.querySelectorAll(".xpui-tooltip__tool")[i]?.getAttribute("data-xpui-value") ?? undefined;

export const demo: Demo<Tooltip> = {
  answer: { none: "It only says what a tool is called. What the tool does is the page's own." },
  async play(tooltip, { wait }) {
    if (!standsOpen(tooltip)) return;
    tooltip.point();
    await wait(800);
    tooltip.point(valueAt(tooltip, 1));
    await wait(900);
    tooltip.point(valueAt(tooltip, 2));
    await wait(700);
    tooltip.point(valueAt(tooltip, 1));
    await wait(500);
  },
  connect: `// the tools are buttons like any other: listen for their click
document.querySelector(".xpui-tooltip").addEventListener("click", ({ target }) => {
  const value = target.closest("[data-xpui-value]")?.getAttribute("data-xpui-value");
  if (value === "link") copyLink(); // your own work
});`,
  rest(tooltip) {
    tooltip.point(standsOpen(tooltip) ? valueAt(tooltip, 1) : undefined);
  },
};
