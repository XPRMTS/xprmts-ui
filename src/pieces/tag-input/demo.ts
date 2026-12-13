import type { Demo } from "../../core/demo.ts";
import type { mount } from "./tag-input.ts";

type TagInput = ReturnType<typeof mount>;

export const demo: Demo<TagInput> = {
  answer: { none: "Nothing is asked of the page: every word typed is a tag, and a word that is there already is named in a sentence." },
  // a tag that comes and goes, to be seen without a key pressed. It says nothing to a screen reader, and moves no focus
  play: async (tags, { wait }) => {
    await wait(900);
    tags.add(["print"], true);
    await wait(1800);
    tags.remove("print", true);
    await wait(700);
  },
  connect: `// in a <script type="module">, so that it runs after the field's own script
const field = XPUI.tagInput.mount(document.querySelector(".xpui-tag-input"));

field.root.addEventListener("xpui-tag-input-change", ({ detail }) => {
  save(detail.tags); // your own work: the words, in their order
  // only what your page knows, such as a word that is not allowed. The next letter takes it back
  if (detail.tags.includes("spam")) field.setWrong("That word is not allowed.");
});

// a form sends every tag under the name "topics": new FormData(form).getAll("topics")
// field.add(["zine"]) puts a tag there as if it was typed`,
  rest: (tags) => tags.reset(),
};
