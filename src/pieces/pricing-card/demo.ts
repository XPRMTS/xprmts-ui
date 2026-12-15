import type { Demo, DemoFor } from "../../core/demo.ts";
import type { Billing, mount } from "./pricing-card.ts";

type PricingCard = ReturnType<typeof mount>;

/** How it was set before it played. */
const before = new WeakMap<HTMLElement, Billing>();

export const demo: Demo<PricingCard> = {
  answer: { none: "The button says which card was chosen, and the amounts roll on their own." },
  /** To the year, so that every amount rolls and the saving comes, and back. */
  async play(cards, { wait }) {
    before.set(cards.root, cards.billing());
    const first = cards.billing();
    await wait(500);
    cards.set(first === "month" ? "year" : "month");
    await wait(2400);
    cards.set(first);
    await wait(1200);
  },
  connect: `// in a <script type="module">, so that it runs after the cards' own script
const cards = XPUI.pricingCard.mount(document.querySelector(".xpui-pricing-card"));

cards.root.addEventListener("xpui-pricing-card-choose", ({ detail }) => {
  start(detail.plan, detail.billing); // your own work
});`,
  rest(cards) {
    cards.clear();
    const was = before.get(cards.root);
    before.delete(cards.root);
    if (was) cards.set(was);
  },
};

/** Which plan the table showed before it played. */
const shownBefore = new WeakMap<HTMLElement, string>();

/** The table: preview a larger plan, switch to yearly billing and back, then restore the previous plan. */
export const tableDemo: Demo<PricingCard> = {
  answer: { none: "The button shows the chosen plan. The table switches plans immediately." },
  async play(table, { wait }) {
    const first = table.plan() ?? "";
    shownBefore.set(table.root, first);
    const names = [...table.root.querySelectorAll<HTMLInputElement>(".xpui-pricing-card__shown input")].map((input) => input.getAttribute("value") ?? "");
    const larger = names[Math.min(names.indexOf(first) + 1, names.length - 1)] ?? first;
    const billing = table.billing();
    before.set(table.root, billing);
    await wait(500);
    table.show(larger);
    await wait(1600);
    table.set(billing === "month" ? "year" : "month");
    await wait(2000);
    table.set(billing);
    table.show(first);
    await wait(1200);
  },
  connect: `// in a <script type="module">, so that it runs after the table's own script
const table = XPUI.pricingCard.mount(document.querySelector(".xpui-pricing-card"));

table.root.addEventListener("xpui-pricing-card-choose", ({ detail }) => {
  start(detail.plan, detail.billing); // your own work
});`,
  rest(table) {
    table.clear();
    const was = shownBefore.get(table.root);
    shownBefore.delete(table.root);
    if (was) table.show(was);
    const billing = before.get(table.root);
    before.delete(table.root);
    if (billing) table.set(billing);
  },
};

export const demoFor: DemoFor<PricingCard> = (values) => (values.layout === "table" ? tableDemo : demo);
