import type { Demo, DemoFor } from "../../core/demo.ts";
import type { mount } from "./button-group.ts";

type ButtonGroup = ReturnType<typeof mount>;

export const demo: Demo<ButtonGroup> = {
  answer: { none: "What was chosen is marked at once." },
  play: { none: "Only someone who presses it chooses something." },
  connect: `// in a form it needs nothing: what was chosen is sent with it. This is for a page that answers at once
const group = document.querySelector(".xpui-button-group");

group.addEventListener("change", ({ target }) => {
  show(target.value); // your own work
});`,
  rest() {},
};

/** In place of `demo` where each button does something. */
export const acts: Demo<ButtonGroup> = {
  ...demo,
  answer: { none: "What a button does is seen on the page, not on the button." },
  play: { none: "Only someone who presses a button asks for what it does." },
  connect: `const group = document.querySelector(".xpui-button-group");

group.addEventListener("click", ({ target }) => {
  const button = target.closest("button");
  if (!button) return;
  act(button.textContent.trim()); // your own work
});`,
};

export const demoFor: DemoFor<ButtonGroup> = ({ does }) => (does === "act" ? acts : demo);
