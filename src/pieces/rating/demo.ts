import type { Demo, DemoFor } from "../../core/demo.ts";
import type { mount } from "./rating.ts";

type Rating = ReturnType<typeof mount>;

export const demo: Demo<Rating> = {
  answer: { none: "The score stays beside the flames and goes with the form." },
  async play(copy, { wait }) {
    for (const score of [1, 2, 3, 4, 5]) {
      copy.preview(score);
      await wait(160);
    }
    await wait(500);
    copy.preview();
    await wait(600);
  },
  connect: `const { root } = XPUI.rating.mount(document.querySelector(".xpui-rating"));

root.addEventListener("change", ({ target }) => {
  showRating(Number(target.value)); // your own work
});`,
  rest: (copy) => copy.preview(),
};

const average: Demo<Rating> = {
  answer: { none: "The average is read only." },
  play: { none: "The five flames show the average as it stands." },
  connect: { none: "The average needs no script." },
  rest() {},
};

export const demoFor: DemoFor<Rating> = ({ mode }) => mode === "average" ? average : demo;
