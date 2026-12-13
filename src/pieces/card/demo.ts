import type { Demo, DemoFor, Scene } from "../../core/demo.ts";
import type { mount } from "./card.ts";

type Card = ReturnType<typeof mount>;

/** The sample work takes a while, so that it can be seen. */
const WORK_MS = 1300;

const ends = (end: "done" | "fail"): Scene<Card> => async (card, { wait }) => {
  const run = card.start();
  await wait(WORK_MS);
  run[end]();
  await wait(1200);
};

export const demo: Demo<Card> = {
  answer: { on: "xpui-card-act", endings: { Kept: ends("done"), "No answer": ends("fail") }, fails: "No answer" },
  /** It is kept, and taken back. */
  async play(card, { wait }) {
    card.keep();
    await wait(3200);
    card.undo();
    await wait(1200);
  },
  connect: `// in a <script type="module">, so that it runs after the card's own script
const card = XPUI.card.mount(document.querySelector(".xpui-card"));

card.root.addEventListener("xpui-card-act", async () => {
  const run = card.start();
  try {
    await save(run.signal); // your own work
    run.done();
  } catch {
    run.fail();
  }
});
// "xpui-card-undo" says that it was taken back. card.keep() keeps it after all`,
  rest: (card) => card.reset(),
};

/** A link card needs nothing from the page. By itself it shows what a pointer would. */
const asLink: Demo<Card> = {
  answer: { none: "It leads to a page, so nothing changes here." },
  async play(card, { wait }) {
    card.point(0.3);
    await wait(2600);
    card.point(false);
    await wait(900);
  },
  connect: { none: "The whole card is a link. Its line needs nothing from the page." },
  rest: (card) => card.reset(),
};

/** One that was kept before has been answered already. What is left to do is to take it back. */
const keptBefore: Demo<Card> = {
  answer: { none: "It was kept before, and stays so until someone takes it back." },
  play: { none: "It was kept before, and stays so until someone takes it back." },
  connect: `// in a <script type="module">, so that it runs after the card's own script
const card = XPUI.card.mount(document.querySelector(".xpui-card"));

card.root.addEventListener("xpui-card-undo", async () => {
  const isGone = await takeBack(); // your own work
  if (!isGone) card.keep();
});`,
  rest: (card) => card.reset(),
};

const toRead: Demo<Card> = {
  answer: { none: "There is nothing to press on it." },
  play: { none: "It is there to be read, so it keeps still." },
  connect: { none: "It is there to be read, and needs nothing from the page." },
  rest: (card) => card.reset(),
};

export const demoFor: DemoFor<Card> = ({ kind, state }) => {
  if (kind === "link") return asLink;
  if (kind === "read") return toRead;
  return state === "kept" ? keptBefore : demo;
};
