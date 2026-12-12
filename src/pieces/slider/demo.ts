import type { Demo } from "../../core/demo.ts";
import type { mount } from "./slider.ts";

type Slider = ReturnType<typeof mount>;

/** Where it stood before it played. */
const before = new WeakMap<HTMLElement, string>();
const inputOf = ({ root }: Slider): HTMLInputElement => root.querySelector<HTMLInputElement>(".xpui-slider__input")!;

export const demo: Demo<Slider> = {
  answer: { none: "The handle answers under the visitor's own hand, and the number beside it is the answer." },
  /** Up to four fifths and back, as a hand goes: what is added has its own colour until it pauses. */
  async play(copy, { wait }) {
    const input = inputOf(copy);
    before.set(copy.root, input.value);
    const [from, to] = [Number(input.value), Number(input.min) + (Number(input.max) - Number(input.min)) * 0.8];
    for (const [start, end] of [[from, to], [to, from]] as const) {
      await wait(900, (share) => copy.to(start + ((end - start) * (1 - Math.cos(Math.PI * share))) / 2));
      await wait(1500);
    }
  },
  connect: `// in a <script type="module">, so that it runs after the slider's own script
const { root } = XPUI.slider.mount(document.querySelector(".xpui-slider"));

// "input" comes while it moves, "change" once it is let go
root.addEventListener("change", ({ target }) => {
  save(target.value); // your own work
});`,
  rest(copy) {
    const was = before.get(copy.root);
    before.delete(copy.root);
    if (was !== undefined) inputOf(copy).value = was;
    copy.refresh();
  },
};
