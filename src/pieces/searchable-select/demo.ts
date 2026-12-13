import type { Demo } from "../../core/demo.ts";
import type { mount } from "./searchable-select.ts";

type Select = ReturnType<typeof mount>;

/** Only a list that stands open on the page moves by itself. The other one would open over what somebody is reading. */
const standsOpen = ({ root }: Select): boolean => root.getAttribute("data-xpui-stands") === "true";

export const demo: Demo<Select> = {
  answer: { none: "It says what was chosen, and needs no word back from the page." },
  async play(select, { wait }) {
    if (!standsOpen(select)) return;
    // the words go in as if typed, and the rows that don't match close up
    await wait(900);
    select.search("cotton");
    await wait(1400);
    select.search("cotton rag, 2");
    await wait(1400);
    select.search("zzz");
    await wait(1600);
    select.search("");
    await wait(700);
  },
  connect: `// in a <script type="module">, so that it runs after the field's own script
const select = XPUI.searchableSelect.mount(document.querySelector(".xpui-searchable-select"));

select.root.addEventListener("xpui-searchable-select-choose", ({ detail }) => {
  show(detail.value); // your own work. The list is closed, and the focus is in the field
});

// a form sends the value of the chosen row under the name "paper": new FormData(form).get("paper")
// select.choose("Laid Linen, 200 gsm"); // chooses a row by its value, as if it was pressed`,
  rest(select) {
    select.reset();
    if (standsOpen(select)) select.unfold();
  },
};
