import type { Demo, DemoFor } from "../../core/demo.ts";
import type { mount } from "./preview-card.ts";

type Card = ReturnType<typeof mount>;

export const demo: Demo<Card> = {
  answer: { none: "The browser follows each link." },
  play: { none: "A preview would cover part of the page." },
  connect: { none: "The links are the whole connection: each has its address and its page in the markup." },
  rest() {},
};

const standing: Demo<Card> = {
  ...demo,
  async play(card, { wait }) {
    for (const i of [1, 2, 0]) {
      card.point(i);
      await wait(1400);
    }
  },
  rest: (card) => card.point(),
};

export const demoFor: DemoFor<Card> = ({ stands }) => stands ? standing : demo;
