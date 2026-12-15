import type { Demo } from "../../core/demo.ts";
import type { mount } from "./edit-in-place.ts";

type Edit = ReturnType<typeof mount>;

/** What the demo adds, once: it may be run on words that already have it. */
const FRAMED = / and framed$/;

export const demo: Demo<Edit> = {
  answer: {
    on: "enter",
    endings: {
      Saved: async (field, { wait }) => {
        field.edit();
        await wait(500);
        field.draft(`${field.value().replace(FRAMED, "")} and framed`);
        await wait(600);
        field.save();
      },
    },
    fails: { none: "It saves whatever it is given. A save of yours that fails keeps the field open and says so." },
  },
  // the field opens, a word is added, it is saved, and the words are the same again
  play: async (field, { wait }) => {
    const words = field.value();
    field.edit(false); // nobody is there: the focus stays where it is
    await wait(900);
    field.draft(`${words}, framed`);
    await wait(1100);
    field.save();
    await wait(1200);
    field.set(words);
  },
  connect: `// in a <script type="module">, so that it runs after the field's own script
const field = XPUI.editInPlace.mount(document.querySelector(".xpui-edit-in-place"));

// the field waits for your save: if it fails, it stays open with what was written, and says so
field.root.addEventListener("xpui-edit-in-place-save", ({ detail }) => {
  const saved = save(detail.value); // your own work, it returns a promise
  detail.until(saved);
});`,
  rest: (field) => field.reset(),
};
