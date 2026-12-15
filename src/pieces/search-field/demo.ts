import type { Demo } from "../../core/demo.ts";
import type { mount } from "./search-field.ts";

type SearchField = ReturnType<typeof mount>;

const control = (copy: SearchField): HTMLInputElement => copy.root.querySelector<HTMLInputElement>(".xpui-form-field__control")!;

/** Writes as a keyboard would: the value, then the event that tells of it. */
function write(on: HTMLInputElement, text: string): void {
  on.value = text;
  on.dispatchEvent(new Event("input", { bubbles: true }));
}

export const demo: Demo<SearchField> = {
  answer: { none: "The results are your page's own, so what it answers is in the shown lines." },
  play: async (copy, { wait }) => {
    const on = control(copy);
    copy.hush(true);
    for (const text of ["c", "co", "con"]) {
      write(on, text);
      await wait(170);
    }
    copy.setWaiting(true);
    await wait(900);
    copy.setResults(2);
    await wait(1500);
    for (const text of ["co", "c", ""]) {
      write(on, text);
      await wait(90);
    }
    await wait(600);
  },
  connect: `// in a <script type="module">, so that it runs after the field's own script
const search = XPUI.searchField.mount(document.querySelector(".xpui-search-field"));

search.root.addEventListener("input", async ({ target }) => {
  const { value } = target;
  search.setWaiting(true); // the glass breathes while the results are on their way
  const count = await look(value); // your own work: how many things were found
  if (target.value !== value) return; // someone has written on, and the next answer is for that
  search.setResults(count); // the line below says it, and a screen reader hears it
});`,
  rest(copy) {
    write(control(copy), "");
    copy.setWaiting(false);
    copy.hush(false);
    copy.setWrong();
  },
};
