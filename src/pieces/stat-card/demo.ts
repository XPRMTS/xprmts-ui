import type { Demo } from "../../core/demo.ts";
import type { mount } from "./stat-card.ts";

type StatCard = ReturnType<typeof mount>;

/** Initial display state for restoring after playback. */
const before = new WeakMap<HTMLElement, ReturnType<StatCard["now"]>>();

export const demo: Demo<StatCard> = {
  answer: { none: "It only shows a number: the earlier one stands beside it while it is pointed at." },
  /** The number rolls once, to a little more. Then the earlier value comes out beside it, and goes back. */
  async play(card, { wait }) {
    before.set(card.root, card.now());
    await wait(500);
    card.set(card.now().number.replace(/\d(?=\D*$)/, (digit) => String((Number(digit) + 7) % 10)), "13% more than last week", { trend: "up" });
    await wait(1700);
    card.hint(true);
    await wait(2000);
    card.hint(false);
    await wait(900);
  },
  connect: `// in a <script type="module">, so that it runs after the card's own script
const card = XPUI.statCard.mount(document.querySelector(".xpui-stat-card"));

count("visits"); // your own work
card.set("1,291", "13% more than last week", { trend: "up", earlier: { number: "1,146", date: "Dec 5" } }); // whenever it has changed`,
  rest(card) {
    card.hint(false);
    const was = before.get(card.root);
    before.delete(card.root);
    if (was) card.set(was.number, was.change, { trend: "up" });
  },
};
