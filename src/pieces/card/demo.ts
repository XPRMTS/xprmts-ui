import type { Demo } from "../../core/demo.ts";
import type { mount } from "./card.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The card answers by itself: it takes the colour that was chosen." },
  /** A slice is pulled a little, then all the way, and goes back. In a card without a choice nothing moves. */
  async play(card, { wait }) {
    card.peek("teal", 0.28);
    await wait(700);
    card.peek("teal");
    await wait(1500);
    card.peek();
    await wait(700);
  },
  connect: `// in a <script type="module">, so that it runs after the card's own script
const card = XPUI.card.mount(document.querySelector(".xpui-card"));

card.root.addEventListener("xpui-card-choose", (event) => {
  // the card has the new colour. Give it to the page as well
  document.documentElement.setAttribute("data-xpui-accent", event.detail.accent);
});`,
  rest: (card) => card.peek(),
};
