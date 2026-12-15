import type { Demo } from "../../core/demo.ts";
import type { mount } from "./password-field.ts";

type PasswordField = ReturnType<typeof mount>;

/** What the demo types: a sample, in plain words, that belongs to nobody. */
const SAMPLE = "harbor-lamp-9";

const control = (copy: PasswordField): HTMLInputElement => copy.root.querySelector<HTMLInputElement>(".xpui-form-field__control")!;

/** Writes as a keyboard would: the value, then the event that tells of it. */
function write(on: HTMLInputElement, text: string): void {
  on.value = text;
  on.dispatchEvent(new Event("input", { bubbles: true }));
}

export const demo: Demo<PasswordField> = {
  answer: { none: "The field checks the rules by itself, and what your server knows is for the form around it." },
  play: async (copy, { wait }) => {
    const on = control(copy);
    copy.hush(true);
    for (let i = 1; i <= SAMPLE.length; i++) {
      write(on, SAMPLE.slice(0, i));
      await wait(90);
    }
    await wait(500);
    copy.setShown(true);
    await wait(1400);
    copy.setShown(false);
    await wait(700);
  },
  connect: `// in a <script type="module">, so that it runs after the field's own script
const field = XPUI.passwordField.mount(document.querySelector(".xpui-password-field"));

// only for what your server knows, such as a password that was used before. The rules the field checks by itself
field.root.addEventListener("change", async ({ target }) => {
  const { value, validity } = target;
  if (!validity.valid) return;
  const problem = await ask(value); // your own work: a sentence, or nothing
  if (problem && target.value === value) field.setWrong(problem);
});`,
  rest(copy) {
    control(copy).value = "";
    copy.setShown(false, "at once");
    copy.update();
    copy.setWrong();
    copy.hush(false);
  },
};
