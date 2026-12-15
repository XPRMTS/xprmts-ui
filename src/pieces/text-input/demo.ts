import type { Demo } from "../../core/demo.ts";
import type { mount } from "./text-input.ts";

type TextInput = ReturnType<typeof mount>;

/** What each kind gets wrong when it is written in a hurry, and the same thing right. The free text has nothing to get wrong but nothing. */
const SLIPS: Readonly<Record<string, readonly [wrong: string, right: string]>> = {
  email: ["name@example,com", "name@example.com"],
  decimal: ["12,5x", "12,5"],
  tel: ["+1 555 O100", "+1 555 0100"],
  url: ["example.com", "https://example.com"],
  "": ["", "Night shift"],
};

const control = (copy: TextInput): HTMLInputElement => copy.root.querySelector<HTMLInputElement>(".xpui-form-field__control")!;

/** Writes as a keyboard would: the value, then the event that tells of it. */
function write(on: HTMLInputElement, text: string): void {
  on.value = text;
  on.dispatchEvent(new Event("input", { bubbles: true }));
}

export const demo: Demo<TextInput> = {
  answer: { none: "The browser checks what was typed, and the field says what is wrong by itself." },
  play: async (copy, { wait }) => {
    const on = control(copy);
    if (on.readOnly || on.disabled) return;
    const [wrong, right] = SLIPS[on.getAttribute("inputmode") ?? ""] ?? SLIPS[""]!;
    copy.hush(true);
    for (let i = 1; i <= wrong.length; i++) {
      write(on, wrong.slice(0, i));
      await wait(70);
    }
    await wait(350);
    copy.check(); // as when someone leaves it
    await wait(1700);
    write(on, right);
    await wait(900);
  },
  connect: `// in a <script type="module">, so that it runs after the field's own script
const field = XPUI.textInput.mount(document.querySelector(".xpui-text-input"));

// only for what your server knows, such as an address that is taken. The rest the field checks by itself
field.root.addEventListener("change", async ({ target }) => {
  const { value, validity } = target;
  if (!validity.valid) return;
  const problem = await ask(value); // your own work: a sentence, or nothing
  if (problem && target.value === value) field.setWrong(problem);
});`,
  rest(copy) {
    const on = control(copy);
    if (!on.readOnly && !on.disabled) on.value = "";
    copy.setWrong();
    copy.hush(false);
  },
};
