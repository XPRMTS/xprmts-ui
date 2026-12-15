import type { Demo } from "../../core/demo.ts";
import type { mount } from "./text-area.ts";

type TextArea = ReturnType<typeof mount>;

/** What the demo writes: plain words that belong to nobody. */
const SAMPLE = "Please ring twice. The entrance is in the yard. ";

const control = (copy: TextArea): HTMLTextAreaElement => copy.root.querySelector<HTMLTextAreaElement>(".xpui-form-field__control")!;
const text = (length: number): string => SAMPLE.repeat(Math.ceil(length / SAMPLE.length) + 1).slice(0, length);

/** Writes as a keyboard would: the value, then the event that tells of it. */
function write(on: HTMLTextAreaElement, words: string): void {
  on.value = words;
  on.dispatchEvent(new Event("input", { bubbles: true }));
}

export const demo: Demo<TextArea> = {
  answer: { none: "The browser holds the form back past the limit, and the field says how many to take out." },
  play: async (copy, { wait }) => {
    const on = control(copy);
    const { max } = copy;
    const step = Math.ceil(max / 14);
    copy.hush(true);
    for (let at = step; at < max; at += step) {
      write(on, text(at));
      await wait(60);
    }
    write(on, text(max));
    await wait(500);
    write(on, text(max + 6)); // past the limit: nothing is cut
    await wait(1500);
    write(on, text(max)); // six taken back
    await wait(1300);
  },
  connect: `// in a <script type="module">, so that it runs after the field's own script
const area = XPUI.textArea.mount(document.querySelector(".xpui-text-area"));

// only for what your server knows. The limit and the height the field keeps by itself
area.root.addEventListener("change", async ({ target }) => {
  const { value, validity } = target;
  if (!validity.valid) return;
  const problem = await ask(value); // your own work: a sentence, or nothing
  if (problem && target.value === value) area.setWrong(problem);
});`,
  rest(copy) {
    write(control(copy), "");
    copy.setWrong();
    copy.hush(false);
  },
};
