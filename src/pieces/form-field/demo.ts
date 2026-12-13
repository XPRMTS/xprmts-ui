import type { Demo } from "../../core/demo.ts";
import type { mount } from "./form-field.ts";

export const demo: Demo<ReturnType<typeof mount>> = {
  answer: { none: "The browser checks what was typed, and the field says what is wrong by itself." },
  play: { none: "It would complain about something that nobody has typed." },
  connect: `// in a <script type="module">, so that it runs after the field's own script
const field = XPUI.formField.mount(document.querySelector(".xpui-form-field"));

// only for what your server knows, such as an address that is taken. The rest the field checks by itself
field.root.addEventListener("change", async ({ target }) => {
  const { value, validity } = target;
  if (!validity.valid) return;
  const problem = await ask(value); // your own work: a sentence, or nothing
  if (problem && target.value === value) field.setWrong(problem);
});`,
  rest: (field) => field.setWrong(),
};
